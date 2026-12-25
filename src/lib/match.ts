import { ageOf, type Person } from "./people";

export type MatchFields = Pick<
  Person,
  | "id"
  | "gender"
  | "status"
  | "date_of_birth"
  | "birth_year"
  | "approx_age"
  | "country"
  | "religious_level"
  | "kosher_level"
  | "community"
  | "pref_age_min"
  | "pref_age_max"
  | "pref_age_younger"
  | "pref_age_older"
  | "hair"
  | "pref_hair"
  | "pref_religious"
  | "pref_kosher"
  | "pref_community"
  | "pref_countries"
  | "pref_anywhere"
  | "height_cm"
  | "pref_height_min"
  | "languages"
  | "pref_languages"
>;

/** yes = fits both ways, no = fails at least one way, unknown = not enough information to say. */
export type Verdict = "yes" | "no" | "unknown";
export type CriterionKey = "age" | "religious" | "kosher" | "type" | "hair" | "height" | "language" | "location";
export const CRITERIA: { key: CriterionKey; label: string }[] = [
  { key: "age", label: "Age" },
  { key: "religious", label: "Religious" },
  { key: "kosher", label: "Kosher" },
  { key: "type", label: "Community" },
  { key: "hair", label: "Hair" },
  { key: "height", label: "Height" },
  { key: "language", label: "Language" },
  { key: "location", label: "Location" },
];

const NOT_AVAILABLE = new Set(["Dating", "Engaged", "Married", "Withdrawn"]);

/** One direction: does `them` fit what `me` is looking for? */
function oneWay(me: MatchFields, them: MatchFields, key: CriterionKey, today: Date): Verdict {
  switch (key) {
    case "age": {
      const a = ageOf(them, today);
      if (!a) return "unknown";
      let lo: number | null = null;
      let hi: number | null = null;
      let slack = a.approx ? 1 : 0;
      if (me.pref_age_younger != null || me.pref_age_older != null) {
        // A gap from their own age, so it stays right as the years pass.
        const mine = ageOf(me, today);
        if (!mine) return "unknown";
        if (mine.approx) slack = 1;
        if (me.pref_age_younger != null) lo = mine.age - me.pref_age_younger;
        if (me.pref_age_older != null) hi = mine.age + me.pref_age_older;
      } else {
        // Older profiles may still have a fixed range.
        lo = me.pref_age_min;
        hi = me.pref_age_max;
        if (lo == null && hi == null) return "unknown";
      }
      // An approximate age gets a year's grace either side.
      if (lo != null && a.age + slack < lo) return "no";
      if (hi != null && a.age - slack > hi) return "no";
      return "yes";
    }
    case "religious":
      if (!me.pref_religious?.length || them.religious_level == null) return "unknown";
      return me.pref_religious.includes(them.religious_level) ? "yes" : "no";
    case "kosher":
      if (!me.pref_kosher?.length || them.kosher_level == null) return "unknown";
      return me.pref_kosher.includes(them.kosher_level) ? "yes" : "no";
    case "type":
      if (!me.pref_community?.length || !them.community?.length) return "unknown";
      return them.community.some((c) => me.pref_community!.includes(c)) ? "yes" : "no";
    case "hair":
      if (!me.pref_hair?.length || !them.hair) return "unknown";
      return me.pref_hair.includes(them.hair) ? "yes" : "no";
    case "height":
      // A minimum, not an ideal: anyone at or above it fits.
      if (!me.pref_height_min || !them.height_cm) return "unknown";
      return them.height_cm >= me.pref_height_min ? "yes" : "no";
    case "language": {
      if (!me.pref_languages?.length || !them.languages?.length) return "unknown";
      const speaks = new Set(them.languages.map((l) => l.name.trim().toLowerCase()));
      return me.pref_languages.some((l) => speaks.has(l.trim().toLowerCase())) ? "yes" : "no";
    }
    case "location":
      if (me.pref_anywhere) return "yes";
      if (!me.pref_countries?.length || !them.country) return "unknown";
      return me.pref_countries.includes(them.country) ? "yes" : "no";
  }
}

function combine(a: Verdict, b: Verdict): Verdict {
  if (a === "no" || b === "no") return "no";
  if (a === "yes" && b === "yes") return "yes";
  return "unknown";
}

export type Match = { person: MatchFields; result: Record<CriterionKey, Verdict>; fits: number; unknowns: number };

/**
 * Opposite-gender people who are available and fit in BOTH directions.
 * Missing information never rules someone out; it shows as unknown.
 * Sorted by most confirmed fits, then fewest unknowns.
 */
export function findMatches(
  me: MatchFields,
  everyone: MatchFields[],
  today = new Date(),
  opts: { excludeOnHold?: boolean } = {},
): Match[] {
  const out: Match[] = [];
  for (const them of everyone) {
    if (them.id === me.id || them.gender === me.gender || NOT_AVAILABLE.has(them.status)) continue;
    if (opts.excludeOnHold && them.status === "On hold") continue;
    const result = {} as Record<CriterionKey, Verdict>;
    let fits = 0;
    let unknowns = 0;
    let fail = false;
    for (const { key } of CRITERIA) {
      const v = combine(oneWay(me, them, key, today), oneWay(them, me, key, today));
      result[key] = v;
      if (v === "no") fail = true;
      else if (v === "yes") fits++;
      else unknowns++;
    }
    if (!fail) out.push({ person: them, result, fits, unknowns });
  }
  return out.sort((a, b) => b.fits - a.fits || a.unknowns - b.unknowns);
}
