import { zodiacOf } from "@/lib/people";
import { Star } from "./Star";

/**
 * A softly glowing star-sign badge with two twinkling sparkles.
 * "sm" sits on card photos; "lg" sits on the profile with the sign's name.
 * The ︎ stops iPhones drawing the symbol as a purple emoji tile.
 */
export function ZodiacBadge({ dob, size = "sm", className = "" }: { dob: string | null | undefined; size?: "sm" | "lg"; className?: string }) {
  const z = zodiacOf(dob);
  if (!z) return null;
  const lg = size === "lg";
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} title={z.name}>
      <span
        className={`zodiac-glow relative inline-flex shrink-0 items-center justify-center rounded-full border border-blush/60 bg-[radial-gradient(circle_at_35%_30%,rgba(246,201,207,.35),var(--wine-band)_70%)] text-cream ${lg ? "h-11 w-11 text-2xl" : "h-7 w-7 text-base"}`}
        aria-hidden="true"
      >
        <span className="leading-none" style={{ fontFamily: '"Segoe UI Symbol","Apple Symbols","Noto Sans Symbols 2",serif' }}>
          {z.symbol}
          {"︎"}
        </span>
        <Star className={`twinkle absolute text-blush ${lg ? "-right-1 -top-1 h-3 w-3" : "-right-0.5 -top-0.5 h-2 w-2"}`} />
        <Star className={`twinkle twinkle-late absolute text-blush ${lg ? "-bottom-0.5 -left-1 h-2 w-2" : "-bottom-0.5 -left-0.5 h-1.5 w-1.5"}`} />
      </span>
      {lg ? <span className="font-display text-xl italic text-blush">{z.name}</span> : <span className="sr-only">{z.name}</span>}
    </span>
  );
}
