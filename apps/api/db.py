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
    with tx(owner) as c:
        c.execute(
            records.insert().values(
                id=uid, owner=owner, kind=kind, created=time.time(), data=data
            )
        )
    return uid


def remove(owner, uid=None):
    q = delete(records).where(records.c.owner == owner)
    if uid:
        q = q.where(records.c.id == uid)
    with tx(owner) as c:
        return c.execute(q).rowcount
