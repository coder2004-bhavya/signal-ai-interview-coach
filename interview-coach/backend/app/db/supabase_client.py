from functools import lru_cache

from supabase import create_client, Client

from app.config import get_settings


@lru_cache
def get_supabase() -> Client:
    settings = get_settings()
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)


async def insert_document_chunks(
    session_id: str, source: str, chunks: list[str], embeddings: list[list[float]]
) -> int:
    sb = get_supabase()
    rows = [
        {"session_id": session_id, "source": source, "content": chunk, "embedding": vec}
        for chunk, vec in zip(chunks, embeddings)
    ]
    if not rows:
        return 0
    sb.table("documents").insert(rows).execute()
    return len(rows)


async def match_documents(
    session_id: str, query_embedding: list[float], source: str | None = None, top_k: int = 4
) -> list[dict]:
    """Calls the match_documents Postgres function (see schema.sql) which does
    a cosine-distance nearest-neighbour search scoped to this session."""
    sb = get_supabase()
    result = sb.rpc(
        "match_documents",
        {
            "query_embedding": query_embedding,
            "match_session_id": session_id,
            "match_source": source,
            "match_count": top_k,
        },
    ).execute()
    return result.data or []


async def save_turn(
    session_id: str,
    question: str,
    transcript: str,
    score: int,
    feedback: str,
    strengths: list[str],
    improvements: list[str],
    focus_area: str,
) -> None:
    sb = get_supabase()
    sb.table("interview_turns").insert({
        "session_id": session_id,
        "question": question,
        "answer_transcript": transcript,
        "score": score,
        "feedback": feedback,
        "strengths": strengths,
        "improvements": improvements,
        "focus_area": focus_area,
    }).execute()


async def get_turns(session_id: str) -> list[dict]:
    sb = get_supabase()
    result = (
        sb.table("interview_turns")
        .select("*")
        .eq("session_id", session_id)
        .order("created_at")
        .execute()
    )
    return result.data or []


async def create_session(session_id: str, role_title: str) -> None:
    sb = get_supabase()
    sb.table("interview_sessions").insert({
        "session_id": session_id,
        "role_title": role_title,
    }).execute()


async def get_session(session_id: str) -> dict | None:
    sb = get_supabase()
    result = (
        sb.table("interview_sessions")
        .select("*")
        .eq("session_id", session_id)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None
