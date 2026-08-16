import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { TallyLight } from "./TallyLight";

interface SetupScreenProps {
  onSubmit: (roleTitle: string, jobDescription: string, resumeFile: File) => void;
  isLoading: boolean;
  errorMessage: string | null;
}

export function SetupScreen({ onSubmit, isLoading, errorMessage }: SetupScreenProps) {
  const [roleTitle, setRoleTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const canSubmit = roleTitle.trim() && jobDescription.trim() && resumeFile && !isLoading;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!resumeFile) return;
    onSubmit(roleTitle.trim(), jobDescription.trim(), resumeFile);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-2xl"
      >
        <TallyLight label="Session setup" />
        <h1 className="font-display text-5xl md:text-6xl mt-4 mb-3 leading-[1.05]">
          Rehearse the interview
          <br />
          <span className="italic text-brass">before it counts.</span>
        </h1>
        <p className="text-paper-dim mb-10 max-w-lg">
          Upload your resume and paste the job description. Every question is
          generated from what's actually in them — not a generic bank.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block font-mono text-xs uppercase tracking-[0.15em] text-paper-dim mb-2">
              Role you're interviewing for
            </label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="e.g. SDR, Frontend Engineer, GTM Engineer"
              className="w-full bg-ink-raised border border-ink-line rounded-lg px-4 py-3 text-paper placeholder:text-paper-dim/50 focus:border-brass transition-colors outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-xs uppercase tracking-[0.15em] text-paper-dim mb-2">
              Job description
            </label>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={6}
              placeholder="Paste the full job description here"
              className="w-full bg-ink-raised border border-ink-line rounded-lg px-4 py-3 text-paper placeholder:text-paper-dim/50 focus:border-brass transition-colors outline-none resize-none"
            />
          </div>

          <div>
            <label className="block font-mono text-xs uppercase tracking-[0.15em] text-paper-dim mb-2">
              Resume (PDF or .txt)
            </label>
            <label className="flex items-center justify-between bg-ink-raised border border-dashed border-ink-line rounded-lg px-4 py-3 cursor-pointer hover:border-brass transition-colors">
              <span className={resumeFile ? "text-paper" : "text-paper-dim/70"}>
                {resumeFile ? resumeFile.name : "Choose a file"}
              </span>
              <span className="font-mono text-xs text-brass">BROWSE</span>
              <input
                type="file"
                accept=".pdf,.txt"
                className="hidden"
                onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          {errorMessage && (
            <p className="text-coral text-sm font-mono">{errorMessage}</p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full bg-brass text-ink font-medium rounded-lg px-6 py-3.5 disabled:opacity-30 disabled:cursor-not-allowed hover:brightness-110 transition-all"
          >
            {isLoading ? "Indexing your materials…" : "Start the interview"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
