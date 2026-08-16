import json
from functools import lru_cache

from groq import Groq

from app.config import get_settings

FOCUS_AREAS = [
    "role fit & motivation",
    "core technical/domain skill",
    "problem-solving under pressure",
    "communication & storytelling",
    "ownership & impact",
]


@lru_cache
def get_groq_client() -> Groq:
    return Groq(api_key=get_settings().GROQ_API_KEY)


async def transcribe_audio(audio_bytes: bytes, filename: str = "answer.webm") -> str:
    client = get_groq_client()
    result = client.audio.transcriptions.create(
        file=(filename, audio_bytes),
        model=get_settings().GROQ_STT_MODEL,
        response_format="text",
    )
    # SDK returns a plain string when response_format="text"
    return str(result).strip()


def _chat_json(system: str, user: str) -> dict:
    client = get_groq_client()
    completion = client.chat.completions.create(
        model=get_settings().GROQ_LLM_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        response_format={"type": "json_object"},
        temperature=0.6,
    )
    return json.loads(completion.choices[0].message.content)


def generate_question(
    role_title: str,
    resume_context: str,
    jd_context: str,
    turn_number: int,
    focus_area: str,
    prior_turns: list[dict],
) -> str:
    history = "\n".join(
        f"Q{i+1}: {t['question']}\nA{i+1} (score {t['score']}/10): {t['answer_transcript'][:300]}"
        for i, t in enumerate(prior_turns)
    ) or "None yet — this is the opening question."

    system = (
        "You are a senior hiring manager conducting a live interview. "
        "Ask exactly one sharp, specific interview question — no preamble, "
        "no numbering, no quotation marks around it. Ground it in the "
        "candidate's actual resume and the job description below, and make "
        "it feel like a natural next question given what's already been asked."
    )
    user = f"""Role being interviewed for: {role_title}

Candidate resume excerpts (retrieved as relevant to this role):
{resume_context}

Job description excerpts:
{jd_context}

Interview so far:
{history}

This is question #{turn_number}. Its focus area should be: {focus_area}.
Write only the question text."""

    completion = get_groq_client().chat.completions.create(
        model=get_settings().GROQ_LLM_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=0.7,
    )
    return completion.choices[0].message.content.strip().strip('"')


def evaluate_answer(
    role_title: str, question: str, transcript: str, resume_context: str, jd_context: str
) -> dict:
    system = (
        "You are a senior hiring manager scoring one interview answer. "
        "Be honest and specific — do not default to high scores. Respond "
        "ONLY with a JSON object matching this exact shape: "
        '{"score": <int 1-10>, "feedback": "<2-3 sentence direct feedback>", '
        '"strengths": ["<short phrase>", ...], "improvements": ["<short phrase>", ...]}'
    )
    user = f"""Role: {role_title}

Relevant resume context:
{resume_context}

Relevant job description context:
{jd_context}

Question asked: {question}

Candidate's transcribed answer:
{transcript}

Score this answer on specificity, relevance to the role, and structure
(e.g. STAR method where applicable). 2-4 strengths, 1-3 improvements."""

    return _chat_json(system, user)


def summarize_session(role_title: str, turns: list[dict]) -> dict:
    turns_text = "\n\n".join(
        f"Q{i+1} ({t['focus_area']}): {t['question']}\n"
        f"Score: {t['score']}/10\nFeedback: {t['feedback']}"
        for i, t in enumerate(turns)
    )
    system = (
        "You are a senior hiring manager writing a final debrief after an "
        "interview. Respond ONLY with a JSON object matching this exact shape: "
        '{"summary": "<3-4 sentence overall debrief>", '
        '"top_strengths": ["<phrase>", ...], "top_improvements": ["<phrase>", ...], '
        '"readiness_label": "<one of: Not ready, Needs practice, Close, Interview-ready>"}'
    )
    user = f"""Role: {role_title}

All turns from this interview:
{turns_text}

Write the final debrief."""

    return _chat_json(system, user)
