from pydantic import BaseModel, Field


class SetupResponse(BaseModel):
    session_id: str
    role_title: str
    resume_chunks_indexed: int
    jd_chunks_indexed: int


class StartInterviewRequest(BaseModel):
    session_id: str


class QuestionResponse(BaseModel):
    question_id: str
    question: str
    turn_number: int
    focus_area: str


class TranscribeResponse(BaseModel):
    transcript: str


class EvaluateRequest(BaseModel):
    session_id: str
    question_id: str
    question: str
    transcript: str


class EvaluateResponse(BaseModel):
    score: int = Field(ge=1, le=10)
    feedback: str
    strengths: list[str]
    improvements: list[str]
    next_question: QuestionResponse | None = None
    interview_complete: bool = False


class SessionSummaryResponse(BaseModel):
    session_id: str
    role_title: str
    overall_score: float
    readiness_label: str
    turn_count: int
    competency_scores: dict[str, float]
    summary: str
    top_strengths: list[str]
    top_improvements: list[str]
