interface TallyLightProps {
  label: string;
  active?: boolean;
}

export function TallyLight({ label, active = true }: TallyLightProps) {
  return (
    <div className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase text-paper-dim">
      <span
        className="tally-dot inline-block w-2 h-2 rounded-full"
        style={{ background: active ? "var(--color-brass)" : "var(--color-ink-line)" }}
      />
      {label}
    </div>
  );
}
