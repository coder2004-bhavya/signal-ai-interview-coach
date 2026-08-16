from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routes.interview import router as interview_router

app = FastAPI(title="AI Interview Coach API", version="1.0.0")

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(interview_router)


@app.get("/health")
def health():
    missing = settings.validate()
    return {
        "status": "ok" if not missing else "missing_config",
        "missing_env_vars": missing,
    }
