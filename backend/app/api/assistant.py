"""Only explicit, session-scoped read tools are supplied to the graph."""

from datetime import timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import func, select

from app.agents import Answer, Context, Question, run
from app.api.adherence import active_sources, overview
from app.api.portal import Patient
from app.api.records import audit
from app.api.visits import directory
from app.models import ClinicalEvent, Role, utcnow
from app.provider import ChatRouter
from app.security import Database, get_user

router = APIRouter(prefix="/portal", tags=["assistant"])


@router.post("/assist")
def assist(data: Question, request: Request, db: Database, user: Patient) -> Answer:
    # POST authentication serializes this patient's calls across API processes.
    count = db.scalar(
        select(func.count())
        .select_from(ClinicalEvent)
        .where(
            ClinicalEvent.actor == user.id,
            ClinicalEvent.action.like("agent:%"),
            ClinicalEvent.created >= utcnow() - timedelta(minutes=1),
        )
    )
    if count >= 15:
        raise HTTPException(429)

    def tool(name, operation):
        def call():
            actor = get_user(request, db)
            if actor.id != user.id or actor.role != Role.patient:
                raise HTTPException(403)
            audit(db, actor, "tool:" + name)
            return operation(actor)

        return call

    s = request.app.state.settings
    provider = ChatRouter(s) if s.llm_endpoint and s.llm_endpoint.get_secret_value() else None
    answer = run(
        Context(
            data,
            tool("directory", lambda _: directory(db)),
            tool("source", lambda actor: active_sources(db, actor)),
            tool("checklist", lambda actor: overview(db, actor)),
            provider,
        )
    )
    audit(db, user, "agent:" + answer.route + ":" + answer.mode)
    db.commit()
    return answer


@router.get("/sources")
def sources(request: Request, db: Database, user: Patient):
    s = request.app.state.settings
    choices = [
        dict(id=id, doctor=doctor, date=date) for id, doctor, date, _ in active_sources(db, user)
    ]
    audit(db, user, "source_list")
    db.commit()
    return {
        "configured": bool(s.llm_endpoint and s.llm_endpoint.get_secret_value()),
        "choices": choices,
    }
