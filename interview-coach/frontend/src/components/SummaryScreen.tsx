import { motion } from "framer-motion";
import { TallyLight } from "./TallyLight";
import type { SessionSummaryResponse } from "../lib/api";

interface SummaryScreenProps {
  summary: SessionSummaryResponse;
  onRestart: () => void;
}

export function SummaryScreen({ summary, onRestart }: SummaryScreenProps) {
  const maxScore = 10;

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl"
      >
        <TallyLight label="Debrief" active={false} />
        <h1 className="font-display text-4xl md:text-5xl mt-4 mb-2">
          {summary.role_title}
        </h1>
        <p className="text-brass font-mono text-sm uppercase tracking-[0.15em] mb-10">
          {summary.readiness_label}
        </p>

        <div className="flex items-end gap-4 mb-10">
          <span className="font-display text-7xl text-brass leading-none">
            {summary.overall_score}
          </span>
          <span className="font-mono text-paper-dim mb-2">
            / 10 across {summary.turn_count} questions
          </span>
        </div>

        <div className="space-y-3 mb-10">
          {Object.entries(summary.competency_scores).map(([area, score]) => (
            <div key={area}>
              <div className="flex justify-between font-mono text-xs uppercase tracking-[0.1em] text-paper-dim mb-1">
                <span>{area}</span>
                <span>{score}/10</span>
              </div>
              <div className="h-1.5 bg-ink-line rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(score / maxScore) * 100}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full bg-brass rounded-full"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-ink-raised border border-ink-line rounded-xl p-8 mb-8">
          <p className="text-paper/90 mb-6">{summary.summary}</p>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.15em] text-teal mb-2">Top strengths</p>
              <ul className="space-y-1">
                {summary.top_strengths.map((s, i) => (
                  <li key={i} className="text-sm text-paper-dim">• {s}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.15em] text-coral mb-2">Focus areas</p>
              <ul className="space-y-1">
                {summary.top_improvements.map((s, i) => (
                  <li key={i} className="text-sm text-paper-dim">• {s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <button
          onClick={onRestart}
          className="w-full border border-ink-line rounded-lg py-3.5 text-paper-dim hover:border-brass hover:text-paper transition-colors"
        >
          Run another session
        </button>
      </motion.div>
    </div>
  );
}
