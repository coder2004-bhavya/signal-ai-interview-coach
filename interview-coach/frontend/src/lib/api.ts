const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export interface SetupResponse {
  session_id: string;
  role_title: string;
  resume_chunks_indexed: number;
  jd_chunks_indexed: number;
}

export interface QuestionResponse {
  question_id: string;
  question: string;
  turn_number: number;
  focus_area: string;
}

export interface EvaluateResponse {
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  next_question: QuestionResponse | null;
  interview_complete: boolean;
}

export interface SessionSummaryResponse {
  session_id: string;
  role_title: string;
  overall_score: number;
  readiness_label: string;
  turn_count: number;
  competency_scores: Record<string, number>;
  summary: string;
  top_strengths: string[];
  top_improvements: string[];
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export async function setupSession(
  roleTitle: string,
  jobDescription: string,
  resumeFile: File
): Promise<SetupResponse> {
  const form = new FormData();
  form.append("role_title", roleTitle);
  form.append("job_description", jobDescription);
  form.append("resume", resumeFile);
  const res = await fetch(`${BASE_URL}/api/setup`, { method: "POST", body: form });
  return handle(res);
}

export async function startInterview(sessionId: string): Promise<QuestionResponse> {
  const res = await fetch(`${BASE_URL}/api/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId }),
  });
  return handle(res);
}

export async function transcribeAudio(audioBlob: Blob): Promise<{ transcript: string }> {
  const form = new FormData();
  form.append("audio", audioBlob, "answer.webm");
  const res = await fetch(`${BASE_URL}/api/transcribe`, { method: "POST", body: form });
  return handle(res);
}

export async function evaluateAnswer(
  sessionId: string,
  questionId: string,
  question: string,
  transcript: string
): Promise<EvaluateResponse> {
  const res = await fetch(`${BASE_URL}/api/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: sessionId,
      question_id: questionId,
      question,
      transcript,
    }),
  });
  return handle(res);
}

export async function getSummary(sessionId: string): Promise<SessionSummaryResponse> {
  const res = await fetch(`${BASE_URL}/api/summary/${sessionId}`);
  return handle(res);
}
