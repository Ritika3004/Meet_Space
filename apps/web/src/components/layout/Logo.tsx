export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-lg font-bold tracking-tight ${inverted ? "text-white" : "text-fg"}`}>
      <span aria-hidden className={`grid size-8 place-items-center rounded-[0.6rem] ${inverted ? "bg-white/20 ring-1 ring-white/30" : "bg-brand-gradient shadow-sm"}`}>
        <svg viewBox="0 0 32 32" className="size-5">
          <path d="M8 23V9l8 8 8-8v14" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      MeetSpace
    </span>
  );
}
