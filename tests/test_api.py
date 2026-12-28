import os, tempfile

os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mkdtemp() + "/test.db"
for k in (
    "WHISPER_MODEL",
    "LOCAL_MODEL",
    "GEMINI_API_KEY",
    "E5_MODEL",
    "TAVILY_API_KEY",
    "SUPABASE_URL",
):
    os.environ.pop(k, None)
from fastapi.testclient import TestClient
from apps.api.main import app, prefix, origin
from ai import agents
import pytest

c = TestClient(app)


def account():
    return {"Authorization": "Bearer " + c.post(prefix + "/auth/guest").json()["token"]}


def test_health():
    assert c.get(prefix + "/health").json()["generation"] == False
    assert c.get("/docs").is_success
    assert "x-request-id" in c.get(prefix + "/health").headers


def test_permission():
    assert c.get(prefix + "/documents").status_code == 401
    assert (
        c.get(
            prefix + "/export", headers={"Authorization": "Bearer invalid"}
        ).status_code
        == 401
    )


def test_docs():
    a, b = account(), account()
    f = {"file": ("book.txt", b"Deadlock occurs when processes wait for one another.")}
    r = c.post(prefix + "/documents/upload", headers=a, files=f)
    assert r.status_code == 200, r.text
    assert c.post(prefix + "/documents/upload", headers=a, files=f).status_code == 409
    for h, n in [(a, 1), (b, 0)]:
        assert (
            len(
                c.post(
                    prefix + "/documents/search", headers=h, json={"text": "deadlock"}
                ).json()
            )
            == n
        )
    assert not c.delete(prefix + "/items/" + r.json()["id"], headers=b).json()[
        "deleted"
    ]
    assert (
        c.delete(prefix + "/items/" + r.json()["id"], headers=a).json()["deleted"] == 1
    )


@pytest.mark.parametrize(
    "name,data",
    [("bad.pdf", b"garbage"), ("a.txt", b""), ("x.exe", b"a"), ("a.docx", b"x")],
)
def test_bad(name, data):
    assert (
        c.post(
            prefix + "/documents/upload",
            headers=account(),
            files={"file": (name, data)},
        ).status_code
        == 422
    )


def test_large():
    assert (
        c.post(
            prefix + "/documents/upload",
            headers=account(),
            files={"file": ("a.txt", b"a" * 6000001)},
        ).status_code
        == 413
    )


def test_audio():
    assert (
        c.post(
            prefix + "/voice/transcribe",
            headers=account(),
            files={"file": ("a.wav", b"")},
        ).status_code
        == 422
    )


def test_missing():
    assert (
        c.post(prefix + "/chat", headers=account(), json={"text": "hello"}).status_code
        == 503
    )


def test_chat(monkeypatch):
    monkeypatch.setattr(agents, "generate", lambda *args: iter(["one", "two"]))
    h = account()
    assert (
        c.post(prefix + "/chat", headers=h, json={"text": "hi"}).json()["answer"]
        == "onetwo"
    )
    assert c.get(prefix + "/items/message", headers=h).json()[0]["answer"] == "onetwo"
    assert c.get(prefix + "/items/message", headers=account()).json() == []
    assert c.delete(prefix + "/data", headers=h).is_success
    assert c.get(prefix + "/items/message", headers=h).status_code == 401


def test_ws(monkeypatch):
    monkeypatch.setattr(agents, "generate", lambda *args: iter(["one"]))
    h = account()
    with c.websocket_connect("/ws/conversation", headers={"origin": origin}) as ws:
        ws.send_json({"token": h["Authorization"][7:], "request": {"text": "quiz me"}})
        assert ws.receive_json()["agent"] == "Study"
        assert ws.receive_json()["delta"] == "one"
        assert ws.receive_json()["done"]


@pytest.mark.parametrize(
    "q,agent",
    [
        ("Explain DP Hindi mein", "Study"),
        ("अनुवाद", "Translate"),
        ("விளக்கு", "Study"),
        ("వివరించు", "Study"),
        ("remind me", "Productivity"),
        ("नमस्ते", "General"),
    ],
)
def test_routes(q, agent):
    assert agents.route(q) == agent


def test_check():
    assert agents.verify("x [3]", [{"id": 1}]) == "Unknown citation"
    assert agents.verify("x", []) == "No citation"


def test_sse(monkeypatch):
    def broken(*args):
        raise TimeoutError()

    monkeypatch.setattr(agents, "generate", broken)
    assert (
        '"error"'
        in c.post(prefix + "/chat/stream", headers=account(), json={"text": "hi"}).text
    )
