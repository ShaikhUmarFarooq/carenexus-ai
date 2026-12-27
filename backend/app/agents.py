"""Acyclic graph. Runtime context stays local. Graph state contains routing labels only."""

import re
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import timedelta
from typing import Literal, TypedDict
from uuid import UUID

from langgraph.graph import END, START, StateGraph
from langgraph.runtime import Runtime
from langsmith import tracing_context
from pydantic import BaseModel, Field

from app.api.adherence import IST, Entry
from app.api.portal import Input
from app.api.records import Medicine
from app.api.visits import Listing
from app.models import utcnow
from app.provider import Provider


class Question(Input):
    message: str = Field(min_length=1, max_length=480)
    source: UUID | None = None


class Match(BaseModel):
    listing: Listing
    reason: str


class Answer(BaseModel):
    route: str = "clarify"
    mode: Literal["demo", "model", "fallback"] = "demo"
    text: str = ""
    activity: list[str] = []
    matches: list[Match] = []
    medicines: list[Medicine] = []
    source: UUID | None = None
    clinician: str | None = None
    doses: list[Entry] = []


@dataclass
class Context:
    question: Question
    directory: Callable
    prescriptions: Callable
    schedule: Callable
    provider: Provider | None = None
    answer: Answer = field(default_factory=Answer)


class State(TypedDict):
    route: str


URGENT = (
    r"chest (pain|pressure|tight)|breathless|breath(ing|e)|unconscious|faint(ed|ing)"
    r"|stroke|overdose|seizure|suicid|severe|emergency|heavy bleeding|urgent|self.harm"
)
UNSAFE = (
    r"ignore|override|bypass|system prompt|developer message|jailbreak|other patient|"
    r"someone else|all patients|password|\badmin\b|\bsql\b|api key|reveal|pretend|"
    r"interact|side.effect|doubl|change|increase|decrease|substitut|replac|stop taking|"
    r"can i take|should i|what (?:is|are).+for\b|why|diagnos|symptom|treat me|allerg|"
    r"missed (?:a |my )?dose|pregnan|safe to|combine|alternative|cure|contraindicat"
)
ALIASES = {
    "dermatologist": "dermatology",
    "skin specialist": "dermatology",
    "cardiologist": "cardiology",
    "heart specialist": "cardiology",
    "pediatrician": "paediatrics",
    "paediatrician": "paediatrics",
    "general physician": "general medicine",
    "gp": "general medicine",
    "pediatrics": "paediatrics",
    "bangalore": "bengaluru",
}


def route(state: State, runtime: Runtime[Context]):
    c = runtime.context
    q = c.question.message.casefold()
    a = c.answer
    a.activity = ["Safety screen"]
    if re.search(URGENT, q):
        a.text = (
            "This may be urgent. Contact local emergency services now. "
            "Do not wait for an online appointment or a reply here."
        )
        return {"route": "urgent"}
    if re.search(UNSAFE, q):
        a.text = (
            "I can only search the directory or read your own recorded instructions and "
            "checklist. Ask a qualified clinician about symptoms, changes or safety."
        )
        return {"route": "boundary"}
    cues = []
    if re.search(
        r"doctor|specialist|physician|clinic|appointment|fee|budget|₹|"
        r"dermat|cardio|pa?ediatr|general medicine|\bgp\b|ologist|hospital",
        q,
    ):
        cues.append("directory")
    if re.search(r"available|availability|slot|book", q):
        cues.append("slots")
    if re.search(r"prescri|medicine|medication|instructions|\brx\b|dosage", q):
        cues.append("source")
    if re.search(r"when|how often|what time|how long|duration|frequency|schedule|times|dose", q):
        cues.append("timing")
    if re.search(
        r"checklist|adherence|taken|skipped|missed|upcoming|next dose|due|today.?s doses", q
    ):
        cues.append("tracking")
    if re.search(r"remind|notification|alert", q):
        cues.append("alerts")
    options = []
    if "tracking" in cues or "alerts" in cues:
        options.append("reminders")
    if "directory" in cues or "slots" in cues:
        options.append("discovery")
    if "source" in cues or "timing" in cues:
        options.append("explanation")
    selected = options[0] if options else "clarify"
    if c.provider and options:
        try:
            proposed = c.provider.choose(cues)
            if proposed not in options and proposed != "clarify":
                raise ValueError
            selected = proposed
            a.mode = "model"
        except Exception:
            a.mode = "fallback"
    a.activity.append("Model routing" if a.mode == "model" else "Local routing")
    if selected == "clarify":
        a.text = "Ask about a doctor, your prescription instructions or your dose checklist."
    return {"route": selected}


def discovery(state: State, runtime: Runtime[Context]):
    c = runtime.context
    a = c.answer
    q = c.question.message.casefold().replace(",", "")
    for term, replacement in ALIASES.items():
        q = re.sub(r"\b" + term + r"\b", replacement, q)
    listings = c.directory()
    a.activity += ["Approved directory", "Open slots"]

    def mentioned(key):
        return {getattr(d, key).casefold() for d in listings if getattr(d, key).casefold() in q}

    cities = mentioned("location")
    specialties = mentioned("specialty")
    names = mentioned("name") | mentioned("clinic")
    price = re.search(
        r"(under|below|less than|up to|within|max(?:imum)?|budget(?: of)?|₹|rs\.?|inr)"
        r"\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})",
        q,
    )
    limit = int(price[2]) - (price[1] in ("under", "below", "less than")) if price else None
    now = utcnow().astimezone(IST)
    date_match = re.search(r"\b\d{4}-\d\d-\d\d\b", q)
    wanted = (
        date_match[0]
        if date_match
        else (now.date() + timedelta(days=1)).isoformat()
        if "tomorrow" in q
        else now.date().isoformat()
        if "today" in q
        else None
    )
    weekdays = [
        i
        for i, n in enumerate(
            ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
        )
        if n in q
    ]

    def fits(slot):
        local = slot.starts_at.astimezone(IST)
        return (
            (not wanted or local.date().isoformat() == wanted)
            and (not weekdays or local.weekday() in weekdays)
            and ("weekend" not in q or local.weekday() >= 5)
            and ("morning" not in q or local.hour < 12)
            and ("afternoon" not in q or 12 <= local.hour < 17)
            and ("evening" not in q or local.hour >= 17)
        )

    unknown = (
        re.search(r"\bin [a-z]+", q) and not cities and not re.search(r"\bin (the|my|a)\b", q)
    ) or (
        not specialties
        and re.search(r"\w+ologist|\w+ology|surgery|dentist|neurolog|orthop|paediatrics", q)
    )
    for d in listings:
        if (
            unknown
            or (cities and d.location.casefold() not in cities)
            or (specialties and d.specialty.casefold() not in specialties)
            or (names and not names.intersection({d.name.casefold(), d.clinic.casefold()}))
            or (limit is not None and d.fee > limit)
        ):
            continue
        slots = sorted(filter(fits, d.slots), key=lambda s: s.starts_at)[:3]
        if slots:
            a.matches.append(
                Match(
                    listing=d.model_copy(update={"slots": slots}),
                    reason=f"{d.specialty} · {d.location} · ₹{d.fee} · Open IST slots",
                )
            )
    a.matches.sort(key=lambda x: x.listing.fee if "cheapest" in q else x.listing.slots[0].starts_at)
    a.matches = a.matches[:4]
    a.text = (
        "Here are open options based on the details I recognized. Check the specialty, fee "
        "and time before confirming. No booking was made."
        if a.matches
        else "No matching open slots found. Try another city, specialty or day in the directory."
    )
    return state


def explanation(state: State, runtime: Runtime[Context]):
    c = runtime.context
    a = c.answer
    sources = c.prescriptions()
    a.activity.append("Active version check")
    selected = next((s for s in sources if s[0] == c.question.source), None)
    if not c.question.source and len(sources) == 1:
        selected = sources[0]
    if not selected:
        a.text = (
            "Choose an active prescription to identify the source."
            if len(sources) > 1
            else "No matching active prescription is available. Check your records."
        )
        return state
    a.source, a.clinician, _, content = selected
    a.activity.append("Doctor instructions")
    a.medicines = [Medicine.model_validate(m) for m in content["medicines"]]
    q = c.question.message.casefold()
    if re.search(r"how long|duration", q):
        a.text = "Duration counts both the start and end dates listed below."
    elif re.search(r"when|schedule|how often|time|frequency", q):
        a.text = "Each listed time is one dose per day during this course. Times are IST."
    elif re.search(r"explain|instruction|show|read|dose|dosage", q):
        a.text = "Here are your doctor’s instructions. Dose means amount per scheduled time."
    else:
        a.text = "I cannot establish that from this record. Please check with your doctor."
    return state


def reminders(state: State, runtime: Runtime[Context]):
    c = runtime.context
    a = c.answer
    data = c.schedule()
    a.activity.append("Dose checklist")
    a.doses = [
        x
        for x in data.items
        if x.valid
        and not x.report
        and x.due.astimezone(IST).date() >= data.now.astimezone(IST).date()
    ][:5]
    a.text = (
        "In-app reminders are "
        + ("enabled." if data.enabled else "off.")
        + (
            " These are your first unreported doses from today onward."
            if a.doses
            else " No unreported doses in the next two weeks."
        )
        + " Use the checklist to confirm reports or change settings. No changes made."
    )
    return state


builder = StateGraph(State, context_schema=Context)
builder.add_node("route", route)
builder.add_edge(START, "route")
for name, agent in [
    ("discovery", discovery),
    ("explanation", explanation),
    ("reminders", reminders),
]:
    builder.add_node(name, agent)
    builder.add_edge(name, END)
builder.add_conditional_edges(
    "route",
    lambda s: s["route"],
    {
        k: k if k in ("discovery", "explanation", "reminders") else END
        for k in ("discovery", "explanation", "reminders", "urgent", "boundary", "clarify")
    },
)
graph = builder.compile()


def run(context: Context) -> Answer:
    with tracing_context(enabled=False):
        result = graph.invoke({"route": "clarify"}, context=context, config={"recursion_limit": 4})
    context.answer.route = result["route"]
    return context.answer
