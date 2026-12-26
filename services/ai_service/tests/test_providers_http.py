from dataclasses import replace
import json

from app import config as cfg_mod
from app.config import settings
from app.providers import base as base_mod
from app.providers import gemini as gemini_mod
from app.providers import groq as groq_mod
from app.providers.gemini import GeminiProvider
from app.providers.groq import GroqProvider


class _R:
    def __init__(self, d):
        self._d = d
        self.status_code = 200

    def raise_for_status(self):
        return None

    def json(self):
        return self._d


class _C:
    def __init__(self, d):
        self._d = d
        self.calls = []

    def post(self, url, **kw):
        self.calls.append({"url": url, **kw})
        return _R(self._d)


def test_shared_client_and_headers(monkeypatch):
    gp = {"candidates": [{"content": {"parts": [{"text": json.dumps({"topics": ["A", "B", "C", "D"]})}]}}]}
    qp = {"choices": [{"message": {"content": json.dumps({"topics": ["A", "B", "C", "D"]})}}]}

    c1 = _C(gp)
    g_settings = replace(settings, gemini_api_key="k1")
    monkeypatch.setattr(base_mod, "get_http_client", lambda: c1, raising=False)
    monkeypatch.setattr(base_mod, "http_client", c1, raising=False)
    monkeypatch.setattr(cfg_mod, "settings", g_settings, raising=False)
    monkeypatch.setattr(base_mod, "settings", g_settings, raising=False)
    monkeypatch.setattr(gemini_mod, "settings", g_settings, raising=False)
    monkeypatch.setattr(gemini_mod.httpx, "post", c1.post, raising=False)

    GeminiProvider().generate("p", "outline")
    assert c1.calls[0]["params"]["key"] == "k1"

    c2 = _C(qp)
    q_settings = replace(settings, groq_api_key="k2")
    monkeypatch.setattr(base_mod, "get_http_client", lambda: c2, raising=False)
    monkeypatch.setattr(base_mod, "http_client", c2, raising=False)
    monkeypatch.setattr(cfg_mod, "settings", q_settings, raising=False)
    monkeypatch.setattr(base_mod, "settings", q_settings, raising=False)
    monkeypatch.setattr(groq_mod, "settings", q_settings, raising=False)
    monkeypatch.setattr(groq_mod.httpx, "post", c2.post, raising=False)

    GroqProvider().generate("p", "outline")
    assert c2.calls[0]["url"]