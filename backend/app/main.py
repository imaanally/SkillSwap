
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from alembic import command
from alembic.config import Config

from app.config import FRONTEND_URL
from app.routes import auth, users, skills, exchanges


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Run database migrations before starting the API
    alembic_ini = Path(__file__).resolve().parent.parent / "alembic.ini"
    alembic_cfg = Config(str(alembic_ini))

    command.upgrade(alembic_cfg, "head")

    yield


app = FastAPI(
    title="SkillSwap API",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_origin_regex=r"https://skill-swap-[a-z0-9-]+-imaanally\.vercel\.app",
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(skills.router)
app.include_router(exchanges.router)


@app.get("/")
def root():
    return {"message": "SkillSwap API is running"}
