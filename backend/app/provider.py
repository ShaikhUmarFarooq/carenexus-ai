"""Optional chat-completions adapter. Its entire input alphabet is fixed here."""

import json
from typing import Literal, Protocol
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from pydantic import BaseModel, ConfigDict

Intent = Literal["discovery", "explanation", "reminders", "clarify"]
CUES = {
    "directory": "Find a healthcare provider",
    "slots": "Look for available times",
    "source": "Read my prescription",
    "timing": "Explain the listed times",
    "tracking": "Review my checklist",
    "alerts": "Review notification preferences",
}


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    intent: Intent


class Provider(Protocol):
    def choose(self, cues: list[str]) -> Intent: ...


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class ChatRouter:
    def __init__(self, settings):
        self.settings = settings

    def choose(self, cues):
        s = self.settings
        endpoint = s.llm_endpoint.get_secret_value()
        url = urlsplit(endpoint)
        if not s.llm_model or not (
            url.scheme == "https"
            or (
                url.scheme == "http"
                and url.hostname in {"localhost", "127.0.0.1", "host.docker.internal"}
            )
        ):
            raise ValueError
        headers = {"Content-Type": "application/json"}
        if s.llm_key and s.llm_key.get_secret_value():
            headers["Authorization"] = "Bearer " + s.llm_key.get_secret_value()
        body = {
            "model": s.llm_model,
            "messages": [
                {
                    "role": "system",
                    "content": 'Route synthetic input. Return {"intent":"discovery"} or replace '
                    "discovery with explanation, reminders or clarify. No other fields.",
                },
                {
                    "role": "user",
                    "content": "Synthetic task: " + ". ".join(CUES[key] for key in cues),
                },
            ],
            "max_tokens": 40,
            "stream": False,
        }
        req = Request(endpoint, json.dumps(body).encode(), headers)
        with build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=3) as response:
            payload = json.loads(response.read(8192))
        return Decision.model_validate_json(payload["choices"][0]["message"]["content"]).intent
