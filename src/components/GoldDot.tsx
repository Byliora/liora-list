/** Liora's private Gold marker: a small gold dot next to a name. Only ever shown inside her app. */
export function GoldDot({ on, className = "" }: { on: boolean | null | undefined; className?: string }) {
  if (!on) return null;
  return (
    <span
      role="img"
      aria-label="Gold"
      title="Gold"
      className={`ml-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff3c4,#e2b341_45%,#a87b17)] align-middle shadow-[0_0_0_1.5px_rgba(251,243,232,.35)] ${className}`}
    />
  );
}
