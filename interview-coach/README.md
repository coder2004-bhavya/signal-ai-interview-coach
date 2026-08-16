# Signal — AI Interview Coach

Full-stack + RAG + LLM interview practice tool. Upload a resume and a job
description, and it runs a live, voice-based mock interview: questions are
generated from *your* actual resume/JD (retrieved via a vector search, not
a canned question bank), you answer by speaking, your answer gets
transcribed and scored by an LLM, and you get a final competency debrief.

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────────┐
│   React     │─────▶│   FastAPI    │─────▶│  Groq (LLM +     │
│  frontend   │◀─────│   backend    │◀─────│  Whisper STT)    │
└─────────────┘      └──────┬───────┘      └─────────────────┘
                             │
                   ┌─────────┴─────────┐
                   ▼                   ▼
          ┌─────────────────┐  ┌──────────────┐
          │ Supabase         │  │ Cohere       │
          │ (Postgres +      │  │ (embeddings) │
          │  pgvector RAG)   │  └──────────────┘
          └─────────────────┘
```

- **RAG**: resume + job description are chunked, embedded (Cohere), and
  stored in Supabase's `pgvector` extension. Every question/evaluation
  retrieves the most relevant chunks by cosine similarity before calling
  the LLM — this is genuine retrieval, not just stuffing the whole resume
  into the prompt.
- **STT**: answers are recorded in-browser and sent to Groq's hosted
  Whisper endpoint for transcription.
- **LLM**: Groq's Llama 3.3 70B generates each question and scores each
  answer (JSON-mode structured output).

Every service above has a genuinely free tier — no credit card required
to get this running.

## Setup

### 1. Get free API keys

| Service | Used for | Get a key |
|---|---|---|
| Groq | LLM + Whisper STT | console.groq.com/keys |
| Supabase | Postgres + pgvector | supabase.com → New project |
| Cohere | Embeddings | dashboard.cohere.com/api-keys |

### 2. Set up the database

In your Supabase project → SQL Editor, paste and run `backend/schema.sql`.
This enables `pgvector` and creates the tables + similarity-search
function the backend uses.

### 3. Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env   # fill in your keys
uvicorn main:app --reload
```

Visit `http://localhost:8000/health` — it should report `"status": "ok"`
once all three keys are filled in.

### 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:8000
npm run dev
```

Visit `http://localhost:5173`.

## Deploying for free

- **Backend** → Render (free web service). Build command
  `pip install -r requirements.txt`, start command
  `uvicorn main:app --host 0.0.0.0 --port $PORT`. Add your env vars in
  Render's dashboard. Note: free Render instances sleep after inactivity —
  the first request after idle will be slow to wake up.
- **Frontend** → Vercel or Netlify. Set `VITE_API_URL` to your deployed
  Render URL as an environment variable, then set `ALLOWED_ORIGINS` on the
  backend to your Vercel/Netlify domain.
- **Database** → Supabase's free tier is already hosted, nothing to deploy.

## Notes on the interview flow

- Each session asks 5 questions, one per focus area: role fit, core
  domain skill, problem-solving, communication, ownership/impact
  (`FOCUS_AREAS` in `backend/app/services/groq_service.py`).
- Scoring is intentionally asked not to default to high scores — the
  prompt explicitly tells the model to be direct.
- The retrieval query changes per question (it's built from the upcoming
  focus area), so each question pulls different, relevant slices of the
  resume/JD rather than the same context every time.
