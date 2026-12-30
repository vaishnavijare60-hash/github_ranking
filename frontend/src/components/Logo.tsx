export function Logo() {
  return (
    <div className="flex items-center gap-2 select-none">
      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-merit-accent text-white shadow-pink">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" />
        </svg>
      </div>
      <span className="font-display text-[22px] font-black uppercase leading-none tracking-[0.02em] text-merit-text">
        MERIT<span className="text-merit-accent">X</span>
      </span>
    </div>
  );
}
