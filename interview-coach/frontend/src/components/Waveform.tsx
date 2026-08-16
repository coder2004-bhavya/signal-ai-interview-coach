interface WaveformProps {
  levels: number[];
  active: boolean;
}

export function Waveform({ levels, active }: WaveformProps) {
  return (
    <div
      className="flex items-center justify-center gap-[3px] h-16"
      role="img"
      aria-label={active ? "Recording — live audio waveform" : "Waveform idle"}
    >
      {levels.map((v, i) => (
        <div
          key={i}
          className="w-[3px] rounded-full transition-[height] duration-75"
          style={{
            height: `${Math.max(6, v * 64)}px`,
            background: active ? "var(--color-brass)" : "var(--color-ink-line)",
          }}
        />
      ))}
    </div>
  );
}
