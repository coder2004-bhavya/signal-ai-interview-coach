import { useState } from "react";
import { SetupScreen } from "./components/SetupScreen";
import { InterviewScreen } from "./components/InterviewScreen";
import { SummaryScreen } from "./components/SummaryScreen";
import {
  setupSession,
  startInterview,
  getSummary,
  type QuestionResponse,
  type EvaluateResponse,
  type SessionSummaryResponse,
} from "./lib/api";

type View = "setup" | "interview" | "loading-summary" | "summary";

const TOTAL_QUESTIONS = 5;

function App() {
  const [view, setView] = useState<View>("setup");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<QuestionResponse | null>(null);
  const [summary, setSummary] = useState<SessionSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSetupSubmit = async (roleTitle: string, jobDescription: string, resumeFile: File) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const setup = await setupSession(roleTitle, jobDescription, resumeFile);
      const firstQuestion = await startInterview(setup.session_id);
      setSessionId(setup.session_id);
      setQuestion(firstQuestion);
      setView("interview");
    } catch {
      setErrorMessage("Setup failed — check the backend is running and your API keys are set.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdvance = async (result: EvaluateResponse) => {
    if (result.interview_complete || !result.next_question) {
      if (!sessionId) return;
      setView("loading-summary");
      try {
        const s = await getSummary(sessionId);
        setSummary(s);
        setView("summary");
      } catch {
        setErrorMessage("Could not load the final debrief.");
        setView("interview");
      }
      return;
    }
    setQuestion(result.next_question);
  };

  const handleRestart = () => {
    setSessionId(null);
    setQuestion(null);
    setSummary(null);
    setView("setup");
  };

  if (view === "setup") {
    return <SetupScreen onSubmit={handleSetupSubmit} isLoading={isLoading} errorMessage={errorMessage} />;
  }

  if (view === "interview" && sessionId && question) {
    return (
      <InterviewScreen
        key={question.question_id}
        sessionId={sessionId}
        question={question}
        totalQuestions={TOTAL_QUESTIONS}
        onAdvance={handleAdvance}
      />
    );
  }

  if (view === "loading-summary") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="font-mono text-sm text-paper-dim">Compiling your debrief…</p>
      </div>
    );
  }

  if (view === "summary" && summary) {
    return <SummaryScreen summary={summary} onRestart={handleRestart} />;
  }

  return null;
}

export default App;
