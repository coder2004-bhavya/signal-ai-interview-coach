import uuid

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.db import supabase_client as db
from app.schemas import (
    EvaluateRequest,
    EvaluateResponse,
    QuestionResponse,
    SessionSummaryResponse,
    SetupResponse,
    StartInterviewRequest,
    TranscribeResponse,
)
from app.services import groq_service
from app.services.embeddings import chunk_text, embed_query, embed_texts
from app.services.groq_service import FOCUS_AREAS
from app.services.resume_parser import extract_text

router = APIRouter(prefix="/api")

TOTAL_QUESTIONS = len(FOCUS_AREAS)


@router.post("/setup", response_model=SetupResponse)
async def setup(
    role_title: str = Form(...),
    job_description: str = Form(...),
    resume: UploadFile = File(...),
):
    resume_bytes = await resume.read()
    resume_text = extract_text(resume.filename or "resume.txt", resume_bytes)
    if not resume_text:
        raise HTTPException(400, "Could not extract any text from that resume file.")

    session_id = str(uuid.uuid4())
    await db.create_session(session_id, role_title)

    resume_chunks = chunk_text(resume_text)
    jd_chunks = chunk_text(job_description)

    resume_vecs = await embed_texts(resume_chunks, input_type="search_document")
    jd_vecs = await embed_texts(jd_chunks, input_type="search_document")

    r_count = await db.insert_document_chunks(session_id, "resume", resume_chunks, resume_vecs)
    j_count = await db.insert_document_chunks(session_id, "job_description", jd_chunks, jd_vecs)

    return SetupResponse(
        session_id=session_id,
        role_title=role_title,
        resume_chunks_indexed=r_count,
        jd_chunks_indexed=j_count,
    )


async def _retrieve_context(session_id: str, query: str) -> tuple[str, str]:
    query_vec = await embed_query(query)
    resume_matches = await db.match_documents(session_id, query_vec, source="resume", top_k=3)
    jd_matches = await db.match_documents(session_id, query_vec, source="job_description", top_k=3)
    resume_context = "\n---\n".join(m["content"] for m in resume_matches) or "(no resume content found)"
    jd_context = "\n---\n".join(m["content"] for m in jd_matches) or "(no job description content found)"
    return resume_context, jd_context


@router.post("/start", response_model=QuestionResponse)
async def start_interview(req: StartInterviewRequest):
    session = await db.get_session(req.session_id)
    if not session:
        raise HTTPException(404, "Session not found. Run setup first.")

    role_title = session["role_title"]
    focus_area = FOCUS_AREAS[0]
    query = f"key skills and experience relevant to {role_title}, focused on {focus_area}"
    resume_ctx, jd_ctx = await _retrieve_context(req.session_id, query)

    question = groq_service.generate_question(
        role_title, resume_ctx, jd_ctx, turn_number=1, focus_area=focus_area, prior_turns=[]
    )

    return QuestionResponse(
        question_id=str(uuid.uuid4()), question=question, turn_number=1, focus_area=focus_area
    )


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(audio: UploadFile = File(...)):
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(400, "Empty audio upload.")
    transcript = await groq_service.transcribe_audio(audio_bytes, audio.filename or "answer.webm")
    return TranscribeResponse(transcript=transcript)


@router.post("/evaluate", response_model=EvaluateResponse)
async def evaluate(req: EvaluateRequest):
    session = await db.get_session(req.session_id)
    if not session:
        raise HTTPException(404, "Session not found. Run setup first.")
    role_title = session["role_title"]

    resume_ctx, jd_ctx = await _retrieve_context(req.session_id, req.question)
    result = groq_service.evaluate_answer(role_title, req.question, req.transcript, resume_ctx, jd_ctx)

    prior_turns = await db.get_turns(req.session_id)
    current_turn_number = len(prior_turns) + 1
    focus_area = FOCUS_AREAS[min(current_turn_number - 1, TOTAL_QUESTIONS - 1)]

    await db.save_turn(
        req.session_id,
        req.question,
        req.transcript,
        result["score"],
        result["feedback"],
        result["strengths"],
        result["improvements"],
        focus_area,
    )

    next_turn_number = current_turn_number + 1
    if next_turn_number > TOTAL_QUESTIONS:
        return EvaluateResponse(**result, next_question=None, interview_complete=True)

    next_focus = FOCUS_AREAS[next_turn_number - 1]
    all_turns = await db.get_turns(req.session_id)
    next_query = f"{role_title} — {next_focus}"
    next_resume_ctx, next_jd_ctx = await _retrieve_context(req.session_id, next_query)
    next_question_text = groq_service.generate_question(
        role_title, next_resume_ctx, next_jd_ctx, next_turn_number, next_focus, all_turns
    )

    next_question = QuestionResponse(
        question_id=str(uuid.uuid4()),
        question=next_question_text,
        turn_number=next_turn_number,
        focus_area=next_focus,
    )
    return EvaluateResponse(**result, next_question=next_question, interview_complete=False)


@router.get("/summary/{session_id}", response_model=SessionSummaryResponse)
async def summary(session_id: str):
    session = await db.get_session(session_id)
    if not session:
        raise HTTPException(404, "Session not found.")
    turns = await db.get_turns(session_id)
    if not turns:
        raise HTTPException(400, "No completed turns yet for this session.")

    overall_score = round(sum(t["score"] for t in turns) / len(turns), 1)
    competency_scores = {t["focus_area"]: float(t["score"]) for t in turns}

    debrief = groq_service.summarize_session(session["role_title"], turns)

    return SessionSummaryResponse(
        session_id=session_id,
        role_title=session["role_title"],
        overall_score=overall_score,
        readiness_label=debrief["readiness_label"],
        turn_count=len(turns),
        competency_scores=competency_scores,
        summary=debrief["summary"],
        top_strengths=debrief["top_strengths"],
        top_improvements=debrief["top_improvements"],
    )
