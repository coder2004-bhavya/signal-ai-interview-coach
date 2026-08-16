import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TallyLight } from "./TallyLight";
import { Waveform } from "./Waveform";
import { useRecorder } from "../hooks/useRecorder";
import { transcribeAudio, evaluateAnswer, type EvaluateResponse, type QuestionResponse } from "../lib/api";

type Stage = "idle" | "recording" | "transcribing" | "review" | "evaluating" | "result";

interface InterviewScreenProps {
  sessionId: string;
  question: QuestionResponse;
  totalQuestions: number;
  onAdvance: (result: EvaluateResponse) => void;
}

export function InterviewScreen({ sessionId, question, totalQuestions, onAdvance }: InterviewScreenProps) {
  const { isRecording, levels, error: micError, start, stop } = useRecorder();
  const [stage, setStage] = useState<Stage>("idle");
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<EvaluateResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleToggleRecord = async () => {
    if (isRecording) {
      setStage("transcribing");
      const blob = await stop();
      try {
        const { transcript: t } = await transcribeAudio(blob);
        setTranscript(t);
        setStage("review");
      } catch {
        setApiError("Could not transcribe that answer. Try recording again.");
        setStage("idle");
      }
    } else {
      setStage("recording");
      await start();
    }
  };

  const handleSubmitAnswer = async () => {
    setStage("evaluating");
    setApiError(null);
    try {
      const res = await evaluateAnswer(sessionId, question.question_id, question.question, transcript);
      setResult(res);
      setStage("result");
    } catch {
      setApiError("Could not score that answer. Check your connection and try again.");
      setStage("review");
    }
  };

  const handleContinue = () => {
    if (result) onAdvance(result);
  };

  const takeLabel = `Take ${String(question.turn_number).padStart(2, "0")} / ${String(totalQuestions).padStart(2, "0")}`;

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <TallyLight label={takeLabel} active={stage === "recording"} />
          <span className="font-mono text-xs uppercase tracking-[0.15em] text-brass">
            {question.focus_area}
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={question.question_id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4 }}
          >
            <h2 className="font-display text-3xl md:text-4xl leading-tight mb-8">
              {question.question}
            </h2>
          </motion.div>
        </AnimatePresence>

        {stage !== "result" && (
          <div className="bg-ink-raised border border-ink-line rounded-xl p-8 mb-6">
            <Waveform levels={levels} active={isRecording} />

            {stage === "transcribing" && (
              <p className="text-center font-mono text-xs text-paper-dim mt-4">Transcribing…</p>
            )}

            {(stage === "idle" || stage === "recording") && (
              <div className="flex justify-center mt-6">
                <button
                  onClick={handleToggleRecord}
                  className={`px-6 py-3 rounded-full font-medium transition-all ${
                    isRecording
                      ? "bg-coral text-paper hover:brightness-110"
                      : "bg-brass text-ink hover:brightness-110"
                  }`}
                >
                  {isRecording ? "Stop recording" : "Start answer"}
                </button>
              </div>
            )}

            {micError && <p className="text-coral text-sm font-mono text-center mt-4">{micError}</p>}

            {stage === "review" && (
              <div className="mt-6">
                <p className="font-mono text-xs uppercase tracking-[0.15em] text-paper-dim mb-2">
                  Transcript
                </p>
                <p className="font-mono text-sm leading-relaxed text-paper/90 bg-ink rounded-lg p-4 mb-4">
                  {transcript || "(no speech detected — try again)"}
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setStage("idle")}
                    className="flex-1 border border-ink-line rounded-lg py-3 text-paper-dim hover:border-brass hover:text-paper transition-colors"
                  >
                    Re-record
                  </button>
                  <button
                    onClick={handleSubmitAnswer}
                    disabled={!transcript}
                    className="flex-1 bg-brass text-ink rounded-lg py-3 font-medium disabled:opacity-30 hover:brightness-110 transition-all"
                  >
                    Submit answer
                  </button>
                </div>
              </div>
            )}

            {stage === "evaluating" && (
              <p className="text-center font-mono text-xs text-paper-dim mt-4">Scoring your answer…</p>
            )}

            {apiError && <p className="text-coral text-sm font-mono text-center mt-4">{apiError}</p>}
          </div>
        )}

        {stage === "result" && result && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-ink-raised border border-ink-line rounded-xl p-8"
          >
            <div className="flex items-baseline gap-3 mb-4">
              <span className="font-display text-5xl text-brass">{result.score}</span>
              <span className="font-mono text-sm text-paper-dim">/ 10</span>
            </div>
            <p className="text-paper/90 mb-6">{result.feedback}</p>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.15em] text-teal mb-2">Worked well</p>
                <ul className="space-y-1">
                  {result.strengths.map((s, i) => (
                    <li key={i} className="text-sm text-paper-dim">• {s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.15em] text-coral mb-2">Sharpen next</p>
                <ul className="space-y-1">
                  {result.improvements.map((s, i) => (
                    <li key={i} className="text-sm text-paper-dim">• {s}</li>
                  ))}
                </ul>
              </div>
            </div>

            <button
              onClick={handleContinue}
              className="w-full mt-8 bg-brass text-ink rounded-lg py-3.5 font-medium hover:brightness-110 transition-all"
            >
              {result.interview_complete ? "See final debrief" : "Next question"}
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
