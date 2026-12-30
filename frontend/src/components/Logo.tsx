export function Logo() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-7 w-7 items-center justify-center rounded-md border border-merit-border-strong bg-merit-surface shadow-soft">
        <svg
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="text-merit-text"
        >
          <rect x="2" y="8" width="2.6" height="6" rx="0.8" fill="#64748B" />
          <rect x="6.7" y="4.5" width="2.6" height="9.5" rx="0.8" fill="var(--accent)" />
          <rect x="11.4" y="2" width="2.6" height="12" rx="0.8" fill="currentColor" />
        </svg>
      </div>
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-merit-text">
        MERIT<span className="text-merit-accent">X</span>
      </span>
    </div>
  );
}
