import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  BellRing,
  BookOpenCheck,
  Compass,
  LockKeyhole,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { submit } from "../auth/session";
import { dateLabel, time, type Listing } from "../visits/api";
import type { Medicine } from "../records/types";
import type { Dose } from "./types";
import { usePrivate } from "./support";

type Sources = { configured: boolean; choices: { id: string; doctor: string; date: string }[] };
type Reply = {
  text: string;
  mode: "demo" | "model" | "fallback";
  route: string;
  activity: string[];
  matches: { listing: Listing; reason: string }[];
  medicines: Medicine[];
  source: string | null;
  clinician: string | null;
  doses: Dose[];
};
const prompts = [
  [Compass, "Find care", "Find a doctor in Pune under ₹800"],
  [BookOpenCheck, "Read a prescription", "Explain my prescription schedule"],
  [BellRing, "Plan my day", "Show my dose checklist"],
] as const;
const agents: Record<string, string> = {
  discovery: "Doctor discovery",
  explanation: "Prescription explanation",
  reminders: "Medication reminders",
  urgent: "Urgent help",
  boundary: "Safety boundary",
  clarify: "Care assistant",
};

function ResponseCard({ answer: a }: { answer: Reply }) {
  return (
    <article className="answer">
      <div className="spread">
        <h2 className="row">
          <Sparkles size={19} />
          {agents[a.route]}
        </h2>
        <span className="agentMode">
          {a.mode === "model"
            ? "Model-assisted routing"
            : a.mode === "fallback"
              ? "Model unavailable · local fallback"
              : "Deterministic demo"}
        </span>
      </div>
      <p className={a.route === "urgent" ? "urgent" : ""}>{a.text}</p>
      {a.matches.map(({ listing: d, reason }) => (
        <Link className="recommend" key={d.listing} href={"/doctors/" + d.listing}>
          <div className="spread">
            <h3>{d.name}</h3>
            <ArrowUpRight size={18} />
          </div>
          {d.clinic}
          <p>{reason}</p>
          <div className="row">
            {d.slots.map((s) => (
              <small className="dynamic" key={s.id}>
                {dateLabel(s.starts_at)} · {time(s.starts_at)}
              </small>
            ))}
          </div>
          <strong>View profile &amp; booking →</strong>
        </Link>
      ))}
      {a.medicines.map((m, i) => (
        <div className="recommend" key={i}>
          <h3>
            {m.name} · {m.strength}
          </h3>
          <p>
            Each dose is {m.dosage} · Route · {m.route}
          </p>
          <div className="row">
            {m.frequency} per day{" "}
            {m.times.map((t) => (
              <small key={t}>{t} IST</small>
            ))}
          </div>
          <p>
            {m.days} days · {m.start} through {m.end}
          </p>
          <strong>Doctor’s instructions</strong>
          <div>{m.instructions}</div>
        </div>
      ))}
      {a.source && (
        <Link className="sourceLink" href="/prescriptions">
          Source · {a.clinician} · <span className="reference">{a.source}</span> ↗
        </Link>
      )}
      {a.doses.map((d) => (
        <div className="recommend spread" key={d.id}>
          <strong>{d.name}</strong>
          <span>
            {dateLabel(d.due)} · {time(d.due)} IST
          </span>
        </div>
      ))}
      {a.route === "reminders" && (
        <Link className="sourceLink" href="/medications">
          Open checklist &amp; reminder settings →
        </Link>
      )}
      {a.route === "discovery" && (
        <Link className="sourceLink" href="/doctors">
          Browse all demo practices →
        </Link>
      )}
      <div className="steps">{a.activity.join("  →  ")}</div>
    </article>
  );
}
export function Assistant({ email }: { email: string }) {
  const sources = usePrivate<Sources>("sources", email);
  const [source, pick] = useState(""),
    [text, type] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [turns, update] = useState<{ question: string; answer: Reply }[]>([]);
  const last = useRef<HTMLDivElement>(null);
  async function ask(message: string) {
    if (!message.trim() || busy) return;
    wait(true);
    warn("");
    type(message);
    try {
      const r = await submit("assist", { message, source: source || null }, "portal");
      if (!r.ok) {
        warn(
          r.status === 429
            ? "Too many requests. Wait a minute and try again."
            : "Check your session and try again.",
        );
        return;
      }
      const answer: Reply = await r.json();
      if (answer.source) pick(answer.source);
      update([...turns.slice(-9), { question: message, answer }]);
      type("");
      requestAnimationFrame(() => last.current?.scrollIntoView({ block: "start" }));
    } catch {
      warn("Assistant unavailable. Retry or use the directory and records directly.");
    } finally {
      wait(false);
    }
  }
  if (sources.isError) return <Button onClick={() => sources.refetch()}>Retry private workspace</Button>;
  if (!sources.data) return <p role="status">Checking available tools…</p>;
  return (
    <div className="assistantLayout">
      <aside className="toolRail">
        <div className="orbital" aria-hidden="true">
          <svg viewBox="0 0 260 142">
            {Array.from({ length: 16 }, (_, i) => (
              <ellipse
                key={i}
                cx="130"
                cy="71"
                rx="99"
                ry="34"
                transform={"rotate(" + (i * 4 - 30) + " 130 71)"}
              />
            ))}
          </svg>
          <Sparkles />
        </div>
        <h1>Care assistant</h1>
        <p>
          {sources.data.configured
            ? "Model routing configured · local fallback available"
            : "Deterministic demo · No LLM connected"}
        </p>
        <label>
          Prescription source
          <select className={source?"dynamic":""} disabled={busy} value={source} onChange={(e) => pick(e.target.value)}>
            <option value="">
              {sources.data.choices.length ? "Auto if only one" : "No active prescriptions"}
            </option>
            {sources.data.choices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id.slice(0, 6)} · {s.doctor} · {dateLabel(s.date)}
              </option>
            ))}
          </select>
        </label>
        <div className="privacyNote">
          <LockKeyhole size={16} />
          Last 10 exchanges in this view only. Leaving clears the conversation.
        </div>
        <button
          disabled={busy || !turns.length}
          onClick={() => {
            update([]);
            type("");
            pick("");
            warn("");
          }}
        >
          <Trash2 size={16} />
          Clear conversation
        </button>
      </aside>
      <section className="paper desk">
        {!turns.length && (
          <>
            <div className="kicker">
              <Sparkles size={18} /> Patient workspace
            </div>
            <h2>How can I help today?</h2>
            <p>Try a request below or ask in your own words. Use synthetic details only.</p>
          </>
        )}
        {turns.map(({ question, answer }, i) => (
          <div className="exchange" key={i} ref={i === turns.length - 1 ? last : null}>
            <div className="question">{question}</div>
            <ResponseCard answer={answer} />
          </div>
        ))}
        <div className={turns.length ? "suggestions short" : "suggestions"}>
          {prompts.map(([Icon, title, example]) => (
            <button key={title} disabled={busy} onClick={() => ask(example)}>
              <Icon size={21} />
              <span>
                <strong>{title}</strong>
                {!turns.length && example}
              </span>
              {!turns.length && <ArrowUpRight size={18} />}
            </button>
          ))}
        </div>
        {busy && <p role="status">Checking access and routing your request…</p>}
        {error && <p role="alert">{error}</p>}
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <textarea
            aria-label="Ask the assistant"
            rows={2}
            placeholder="Ask about care, instructions or reminders…"
            maxLength={480}
            value={text}
            disabled={busy}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                ask(text);
              }
            }}
          />
          <Button type="submit" aria-label="Send question" disabled={!text.trim() || busy}>
            <ArrowUp />
          </Button>
        </form>
        <small>
          For navigation and recorded instructions only. Confirm details in your records. For emergencies,
          contact local emergency services.
        </small>
      </section>
    </div>
  );
}
