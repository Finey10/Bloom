from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routes import router
from app.core.config import settings
from app.database.session import Base, SessionLocal, engine
from app.services.demo_seed import seed_demo_data


def _ensure_sqlite_columns():
    if not settings.DATABASE_URL.startswith("sqlite"):
        return
    with engine.begin() as conn:
        exam_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(exams)")).fetchall()}
        if "choice_rule_json" not in exam_cols:
            conn.execute(text("ALTER TABLE exams ADD COLUMN choice_rule_json TEXT"))
        q_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(questions)")).fetchall()}
        if "bloom_level" not in q_cols:
            conn.execute(text("ALTER TABLE questions ADD COLUMN bloom_level VARCHAR(16)"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_columns()
    db = SessionLocal()
    try:
        seed_demo_data(db, reset=False)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "Bloom: Academic Recovery & Learning Intelligence Platform. "
        "Workflow: DIAGNOSE -> VALIDATE -> RECOVER -> VERIFY. "
        "Note: Demo role & student ID selection is provided for hackathon demonstration and is not production authentication."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
