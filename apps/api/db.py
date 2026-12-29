from sqlalchemy import (
    create_engine,
    Column,
    String,
    Table,
    MetaData,
    JSON,
    Float,
    select,
    delete,
    text,
)
import os, uuid, time, contextlib

url = os.getenv("DATABASE_URL") or "sqlite:///vaani.db"
engine = create_engine(
    url.replace("postgresql://", "postgresql+psycopg://"),
    pool_pre_ping=True,
    hide_parameters=True,
)
meta = MetaData()
records = Table(
    "records",
    meta,
    Column("id", String, primary_key=True),
    Column("owner", String, index=True, nullable=False),
    Column("kind", String, index=True, nullable=False),
    Column("created", Float, index=True),
    Column("data", JSON, nullable=False),
)
if url.startswith("sqlite"):
    meta.create_all(engine)


@contextlib.contextmanager
def tx(owner):
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(text("select set_config('app.owner',:u,true)"), dict(u=owner))
        yield conn


def rows(owner, kind=None, limit=200, offset=0):
    if gateway:
        params = {
            "owner": "eq." + owner,
            "order": "created.desc",
            "offset": offset,
            "limit": limit or 1000,
        }
        if kind:
            params["kind"] = "eq." + kind
        result = []
        while True:
            batch = rest(owner, params=params)
            result.extend(
                dict(id=r["id"], created=r["created"], kind=r["kind"], **r["data"])
                for r in batch
            )
            if limit or len(batch) < 1000:
                return result
            params["offset"] += len(batch)
    q = select(records).where(records.c.owner == owner)
    if kind:
        q = q.where(records.c.kind == kind)
    with tx(owner) as c:
        return [
            dict(id=r.id, created=r.created, kind=r.kind, **r.data)
            for r in c.execute(
                q.order_by(records.c.created.desc()).limit(limit).offset(offset)
            )
        ]


def save(owner, kind, data):
    uid = str(uuid.uuid4())
    if gateway:
        rest(
            owner,
            "POST",
            body=dict(id=uid, owner=owner, kind=kind, created=time.time(), data=data),
        )
        return uid
    with tx(owner) as c:
        c.execute(
            records.insert().values(
                id=uid, owner=owner, kind=kind, created=time.time(), data=data
            )
        )
    return uid


def remove(owner, uid=None):
    if gateway:
        params = {"owner": "eq." + owner, "select": "id"}
        if uid:
            params["id"] = "eq." + uid
        return len(rest(owner, "DELETE", params))
    q = delete(records).where(records.c.owner == owner)
    if uid:
        q = q.where(records.c.id == uid)
    with tx(owner) as c:
        return c.execute(q).rowcount


gateway = os.getenv("VAANI_DB_ACCESS")


def rest(owner, method="GET", params=None, body=None):
    import httpx

    headers = {
        "apikey": os.environ["SUPABASE_PUBLISHABLE_KEY"],
        "x-vaani-owner": owner,
        "x-vaani-access": gateway,
        "Prefer": "return=representation",
    }
    response = httpx.request(
        method,
        os.environ["SUPABASE_URL"] + "/rest/v1/records",
        headers=headers,
        params=params,
        json=body,
        timeout=12,
    )
    response.raise_for_status()
    return response.json()


def edit(owner, kind, uid, data):
    """Restrict both the owner and kind even when an ID is known."""
    if gateway:
        return bool(rest(owner, "PATCH", {
            "owner": "eq." + owner, "kind": "eq." + kind,
            "id": "eq." + uid, "select": "id",
        }, {"data": data}))
    with tx(owner) as c:
        return bool(c.execute(records.update().where(
            records.c.owner == owner, records.c.kind == kind, records.c.id == uid
        ).values(data=data)).rowcount)


def sync_board(owner, revision, payload):
    """One board per account. Atomically reject writes against stale revisions."""
    from sqlalchemy.exc import IntegrityError
    import httpx
    uid = str(uuid.uuid5(uuid.NAMESPACE_URL, "vaaniai:board:" + owner))
    record = dict(id=uid, owner=owner, kind="board", created=time.time(), data=payload)
    if gateway:
        if revision:
            return bool(rest(owner, "PATCH", {
                "owner": "eq."+owner, "kind":"eq.board", "id":"eq."+uid,
                "data->>revision":"eq."+revision, "select":"id",
            }, {"data":payload}))
        try:
            rest(owner, "POST", body=record)
            return True
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 409:
                return False
            raise
    try:
        with tx(owner) as conn:
            if not revision:
                conn.execute(records.insert().values(**record))
                return True
            return bool(conn.execute(records.update().where(
                records.c.id==uid, records.c.owner==owner, records.c.kind=="board",
                records.c.data["revision"].as_string()==revision
            ).values(data=payload)).rowcount)
    except IntegrityError:
        return False
