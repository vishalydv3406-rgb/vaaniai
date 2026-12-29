import os, tempfile

os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mkdtemp() + "/test.db"
for k in (
    "VAANI_DB_ACCESS",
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

@pytest.fixture(autouse=True)
def isolated_rate_window():
    from apps.api.main import windows
    windows.clear()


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


def test_rewrite_and_fallback():
    from ai.rag import retrieve
    docs = [dict(name="notes", text="Networks route packets", page=7)]
    assert retrieve("नेटवर्क", docs, lambda *a: iter(["networks"]))[0]["page"] == 7

    def offline(*args):
        raise TimeoutError()

    assert retrieve("packets", docs, offline)[0]["id"] == 1
    assert not retrieve("biology", docs, offline)


def test_summary_sampling():
    from ai.rag import retrieve
    docs = [dict(name="book", page=i, text=str(i)) for i in range(1, 21)]
    hits = retrieve("Summarize this book", docs)
    assert len(hits) == 6 and hits[0]["page"] == 1 and hits[-1]["page"] == 20
    assert all(h["sample"] for h in hits)


def test_plain_search_is_private(monkeypatch):
    from ai import models
    monkeypatch.setattr(models, "generate", lambda *a: pytest.fail("LLM called"))
    h = account()
    c.post(prefix + "/documents/upload", headers=h,
           files={"file": ("note.txt", b"Networks route packets")}).raise_for_status()
    result = c.post(prefix + "/documents/search", headers=h, json={"text":"packets"})
    assert result.json()[0]["name"] == "note.txt"


def test_task_and_memory_scope():
    a,b = account(),account()
    original = {"text":"Read notes","due":100}
    uid = c.post(prefix+"/items/task",json=original,headers=a).json()["id"]
    assert c.get(prefix+"/reminders",headers=a).json()[0]["id"] == uid
    assert c.get(prefix+"/reminders",headers=b).json() == []
    for who,kind in [(a,"memory"),(b,"task")]:
        assert c.post(prefix+"/items/"+kind+"/"+uid, headers=who, json=original).status_code == 404
    assert c.post(prefix+"/items/task/"+uid,headers=a,json={**original,"done":True}).is_success
    assert c.get(prefix+"/reminders",headers=a).json() == []


def test_translation_cache(monkeypatch):
    calls = []
    def model(*args):
        calls.append(1)
        yield "Hello"
    monkeypatch.setattr(agents,"generate",model)
    a,b = account(),account()
    for who, src in [(a,"Hindi"),(a,"Hindi"),(b,"Hindi"),(a,"Marathi")]:
        result = c.post(prefix+"/translate",json={"text":"नमस्ते","source":src},headers=who)
        assert result.json()["answer"] == "Hello"
    assert len(calls)==3


def test_synthesis():
    import wave, io
    a = account()
    for code, word in zip(c.get(prefix+"/languages").json()["synthesis"],
            ["Hello","नमस्ते","வணக்கம்","నమస్కారం","স্বাগতম","नमस्कार","નમસ્તે","ನಮಸ್ಕಾರ",
             "നമസ്കാരം","ਸਤ ਸ੍ਰੀ ਅਕਾਲ","سلام","ନମସ୍କାର","নমস্কাৰ","नमस्ते","नमस्कार","سلام"],strict=True):
        r=c.post(prefix+"/voice/synthesize",headers=a,json={"language":code,"text":word})
        assert r.status_code==200,code
        with wave.open(io.BytesIO(r.content)) as f:
            assert f.getnframes()>500 and any(f.readframes(f.getnframes()))
    assert c.post(prefix+"/voice/synthesize",headers=a,json={"language":"xx","text":"test"}).status_code==422


def test_opt_in_index(monkeypatch):
    from ai import rag, models
    def encode(text, query=False):
        return [1.,0.]
    monkeypatch.setattr(models, "hosted_vector", encode)
    monkeypatch.setattr(rag, "hosted_vector", encode)
    a = account()
    f = {"file":("intro.txt",b"Library opens at nine")}
    c.post(prefix+"/documents/upload?semantic=true",files=f,headers=a).raise_for_status()
    hit = c.post(prefix+"/documents/search",headers=a,json={"text":"पुस्तकालय"}).json()[0]
    assert hit["cosine"]==1 and hit["page"]==1


def test_official_sources(monkeypatch):
    from ai import agents
    import httpx
    monkeypatch.delenv("TAVILY_API_KEY",raising=False)
    monkeypatch.setenv("tavily","fixture")
    def search(*a,**k):
        return httpx.Response(200,json={"results":[dict(url=url,content="summary",title="case") for url in
            ["https://www.india.gov.in","https://example.org"]]})
    monkeypatch.setattr(agents.httpx,"post",search)
    assert [x["url"] for x in agents.web("services",True)]==["https://www.india.gov.in"]


def test_held_citations(monkeypatch):
    from apps.api.main import Ask
    docs = [{"id":1,"url":"https://www.python.org/downloads/","text":"Python"}]
    assert agents.verify("https://wrong.org [1]",docs)=="Link does not match cited URL"
    drafts=iter(["bad [5]","https://www.python.org/downloads/ [1]"])
    monkeypatch.setattr(agents,"generate",lambda *args:iter([next(drafts)]))
    events=list(agents.answer(Ask(mode="Documents",text="Where?"),docs,[],[]))
    assert events[-1]["corrected"]
    assert "bad" not in "".join(e.get("delta","") for e in events)


def test_reject_unsupported_answer(monkeypatch):
    from fastapi import HTTPException
    from apps.api.main import Ask
    monkeypatch.setattr(agents,"generate",lambda *args:iter(["wrong [8]"]))
    with pytest.raises(HTTPException) as ex:
        list(agents.answer(Ask(mode="Documents",text="What?"),[{"id":1}],[],[]))
    assert ex.value.status_code == 422


def test_roundtrip_metrics(monkeypatch):
    from ai.metrics import error_rate, normalize
    from ai import models
    assert error_rate("ab","abc")==0.5
    assert error_rate(["a","b"],["b"])==0.5
    assert normalize("नमस्ते।")=="नमस्ते"
    monkeypatch.setattr(models,"transcribe",lambda data,lang:{"text":"नमस्ते आप कैसे हैं।"})
    result=c.post(prefix+"/evaluation/hi",headers=account()).json()
    assert result["cer"]==0 and result["wer"]==0 and result["duration_s"]>0


def test_bare_links():
    docs=[{"id":1,"url":"https://www.python.org/downloads/"},{"id":2,"url":"https://wiki.python.org/"}]
    assert agents.verify("python.org/downloads [2].",docs)=="Link does not match cited URL"
    assert agents.verify("python.org/downloads [1].",docs).startswith("Source IDs match")


def test_language_hints():
    from ai.models import transcription_hint, SCRIPTS
    from fastapi import HTTPException
    assert len(SCRIPTS)==23
    assert "Telugu script" in transcription_hint("te")
    assert "Tamil script" in transcription_hint("ta")
    assert "native scripts" in transcription_hint("auto")
    with pytest.raises(HTTPException):
        transcription_hint("zz")


def test_account_board_two_clients_and_conflict():
    import uuid
    from apps.api.main import identify
    owner, other = str(uuid.uuid4()), str(uuid.uuid4())
    path = prefix + "/sync/board"
    assert c.get(path,params={"account":owner},headers=account()).status_code==403
    app.dependency_overrides[identify] = lambda: owner
    try:
        second = TestClient(app)
        def read(client):
            return client.get(path,params={"account":owner}).json()
        first = read(c)
        assert first == read(second) == {"items":[],"revision":None}
        entry=dict(id=str(uuid.uuid4()),text="Revise queues",due="",done=False)
        change=dict(account=owner,revision=None,items=[entry])
        response=c.post(path,json=change)
        assert response.status_code==200
        assert second.post(path,json=change).status_code==409
        snapshot=read(second)
        assert snapshot["items"]==[entry]
        snapshot["items"][0]["done"]=True
        assert second.post(path,json=dict(account=owner,**snapshot)).status_code==200
        assert c.post(path,json=dict(account=owner,**snapshot)).status_code==409
        assert read(c)["items"][0]["done"]
        assert c.post(path,json=dict(change,account=other)).status_code==403
        app.dependency_overrides[identify]=lambda: other
        assert c.get(path,params={"account":owner}).status_code==403
        assert c.get(path,params={"account":other}).json()["items"]==[]
    finally:
        app.dependency_overrides.pop(identify,None)


def test_speech_evaluation_catalogue():
    from ai.metrics import SAMPLES, error_rate
    from ai.speech import VOICES
    assert len(SAMPLES)==16 and set(VOICES)==set(SAMPLES)
    assert all(error_rate(text,text)==0 for text in SAMPLES.values())
    assert c.post(prefix+"/evaluation/invalid",headers=account()).status_code==422


def test_stateless_caption_translation(monkeypatch):
    from ai import models
    headers=account()
    path=prefix+"/voice/translate"
    body={"source":"hi","target":"en","text":"आप कैसे हैं"}
    assert c.post(path,json=body).status_code==401
    assert c.post(path,headers=headers,json={**body,"target":"hi"}).status_code==422
    assert c.post(path,headers=headers,json={**body,"target":"unknown"}).status_code==422
    assert c.post(path,headers=headers,json={**body,"text":"x"*1501}).status_code==422
    def generate(system,text,limit):
        assert "Hindi" in system and "English" in system
        assert text==body["text"]
        yield "How are you?"
    monkeypatch.setattr(models,"generate",generate)
    assert c.post(path,headers=headers,json=body).json()=={"text":"How are you?"}
    assert c.get(prefix+"/items/message",headers=headers).json()==[]


def test_utf16_and_bad_encoding():
    h = account()
    contents = "நூலகம் தினமும் திறந்திருக்கும்"
    path = prefix + "/documents/upload"
    r = c.post(path, headers=h, files={"file": ("notes.csv", contents.encode("utf-16"))})
    assert r.status_code == 200
    found = c.post(prefix + "/documents/search", headers=h, json={"text": "நூலகம்"})
    assert found.json()[0]["text"] == contents
    bad = c.post(path, headers=h, files={"file": ("bad.txt", b"\xff\x88")})
    assert bad.status_code == 422 and "UTF-8" in bad.json()["detail"]
