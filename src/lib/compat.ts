import { ageOf, hairText, type Person } from "./people";

/** Everything the compatibility check reads. */
export type CompatFields = Pick<
  Person,
  | "gender"
  | "first_name"
  | "date_of_birth"
  | "birth_year"
  | "approx_age"
  | "country"
  | "city"
  | "height_cm"
  | "religious_level"
  | "kosher_level"
  | "community"
  | "hair"
  | "can_relocate"
  | "languages"
  | "hobbies"
  | "pref_age_min"
  | "pref_age_max"
  | "pref_age_younger"
  | "pref_age_older"
  | "pref_religious"
  | "pref_kosher"
  | "pref_community"
  | "pref_countries"
  | "pref_anywhere"
  | "pref_hair"
>;

export type Part = {
  key: string;
  label: string;
  /** 0–1, or null when there isn't enough information to say. */
  score: number | null;
  note: string;
};

export type Compat = { percent: number | null; parts: Part[]; known: number };

const WEIGHTS: Record<string, number> = {
  age: 20,
  religious: 25,
  kosher: 15,
  location: 15,
  looks: 10,
  type: 8,
  common: 7,
};

const avg = (xs: (number | null)[]) => {
  const k = xs.filter((x): x is number => x != null);
  return k.length ? k.reduce((a, b) => a + b, 0) / k.length : null;
};

/** Does `them` fit `me`'s age wish? 1 / 0 / null. */
function ageWish(me: CompatFields, them: CompatFields, today: Date): number | null {
  const a = ageOf(them, today);
  if (!a) return null;
  let lo: number | null = null;
  let hi: number | null = null;
  let slack = a.approx ? 1 : 0;
  if (me.pref_age_younger != null || me.pref_age_older != null) {
    const mine = ageOf(me, today);
    if (!mine) return null;
    if (mine.approx) slack = 1;
    if (me.pref_age_younger != null) lo = mine.age - me.pref_age_younger;
    if (me.pref_age_older != null) hi = mine.age + me.pref_age_older;
  } else {
    lo = me.pref_age_min;
    hi = me.pref_age_max;
    if (lo == null && hi == null) return null;
  }
  if (lo != null && a.age + slack < lo) return 0;
  if (hi != null && a.age - slack > hi) return 0;
  return 1;
}

/** Closeness of two 1–4 levels, blended with what each says they'd accept. */
function level(
  a: number | null,
  b: number | null,
  aWants: number[] | null,
  bWants: number[] | null,
): number | null {
  const close = a != null && b != null ? [1, 0.6, 0.2, 0][Math.abs(a - b)] : null;
  const ab = aWants?.length && b != null ? (aWants.includes(b) ? 1 : 0) : null;
  const ba = bWants?.length && a != null ? (bWants.includes(a) ? 1 : 0) : null;
  return avg([close, ab, ba]);
}

/** Where most of the community lives in each country (latitude, longitude), to judge travel. */
const HUB: Record<string, [number, number]> = {
  "United Kingdom": [51.51, -0.13], // London
  Israel: [32.08, 34.78], // Tel Aviv
  "United States": [40.71, -74.0], // New York
  Canada: [43.65, -79.38], // Toronto
  Belgium: [51.22, 4.4], // Antwerp
  France: [48.86, 2.35], // Paris
  Netherlands: [52.37, 4.9], // Amsterdam
  Switzerland: [47.37, 8.54], // Zurich
  Monaco: [43.74, 7.42],
  Germany: [52.52, 13.4], // Berlin
  Austria: [48.21, 16.37], // Vienna
  "South Africa": [-26.2, 28.05], // Johannesburg
  Australia: [-37.81, 144.96], // Melbourne
  Argentina: [-34.6, -58.38], // Buenos Aires
  Mexico: [19.43, -99.13], // Mexico City
};

export function kmBetween(a: [number, number], b: [number, number]): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b[0] - a[0]);
  const dLon = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Travel between two countries, as Liora weighs it: a train ride is fine, a long flight much less so. */
function travel(km: number): { score: number; note: string } {
  if (km < 1000) return { score: 0.55, note: "a train or short hop away" };
  if (km < 2000) return { score: 0.4, note: "a short flight" };
  if (km < 5000) return { score: 0.1, note: "a 4–6 hour flight" };
  return { score: 0.05, note: "a long-haul flight" };
}

const MOVE: Record<string, number> = { yes: 0.35, maybe: 0.15 };

function location(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  if (!a.country || !b.country) return { score: null, note: "Need both countries" };
  const sameCity = !!a.city && !!b.city && a.city.trim().toLowerCase() === b.city.trim().toLowerCase();
  if (sameCity && a.country === b.country) return { score: 1, note: `Both in ${a.city}` };
  if (a.country === b.country) {
    return { score: 0.85, note: a.city && b.city ? `${a.city} and ${b.city}` : `Both in ${a.country}` };
  }
  const where = `${a.city || a.country} and ${b.city || b.country}`;
  const ha = HUB[a.country];
  const hb = HUB[b.country];
  const km = ha && hb ? kmBetween(ha, hb) : null;
  const t = km != null ? travel(km) : { score: 0.3, note: "different countries" };
  // Someone willing to move makes distance matter less.
  // So does saying they're open to someone from there.
  const open = (me: CompatFields, them: CompatFields) => (me.pref_anywhere || me.pref_countries?.includes(them.country!) ? 0.15 : 0);
  const lift = Math.max(MOVE[a.can_relocate ?? ""] ?? 0, MOVE[b.can_relocate ?? ""] ?? 0, open(a, b), open(b, a));
  const who = [a, b].filter((p) => p.can_relocate === "yes" || p.can_relocate === "maybe").map((p) => p.first_name);
  const kmText = km != null ? `about ${Math.round(km / 50) * 50} km, ${t.note}` : t.note;
  return {
    score: Math.min(0.85, t.score + lift),
    note: `${where} · ${kmText}${who.length ? ` · ${who.join(" and ")} could move` : ""}`,
  };
}

function looks(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  const ab = a.pref_hair?.length && b.hair ? (a.pref_hair.includes(b.hair) ? 1 : 0) : null;
  const ba = b.pref_hair?.length && a.hair ? (b.pref_hair.includes(a.hair) ? 1 : 0) : null;
  const score = avg([ab, ba]);
  const notes: string[] = [];
  if (ab === 1) notes.push(`${b.first_name} is ${a.first_name}'s type`);
  if (ab === 0) notes.push(`${a.first_name} prefers other than ${hairText(b.hair).toLowerCase()} hair`);
  if (ba === 1) notes.push(`${a.first_name} is ${b.first_name}'s type`);
  if (ba === 0) notes.push(`${b.first_name} prefers other than ${hairText(a.hair).toLowerCase()} hair`);
  if (a.height_cm && b.height_cm) {
    const d = Math.abs(a.height_cm - b.height_cm);
    const taller = a.height_cm > b.height_cm ? a : b;
    notes.push(d === 0 ? "Same height" : `${taller.first_name} is ${d} cm taller`);
  }
  return { score, note: notes.join(" · ") || "Add hair and their type" };
}

function common(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  const lower = (xs: string[] | null | undefined) => new Set((xs ?? []).map((x) => x.trim().toLowerCase()));
  const ha = lower(a.hobbies);
  const shared = (b.hobbies ?? []).filter((h) => ha.has(h.trim().toLowerCase()));
  const la = lower(a.languages?.map((l) => l.name));
  const langs = (b.languages ?? []).map((l) => l.name).filter((n) => la.has(n.trim().toLowerCase()));
  const hasHobbies = !!a.hobbies?.length && !!b.hobbies?.length;
  const hasLangs = !!a.languages?.length && !!b.languages?.length;
  if (!hasHobbies && !hasLangs) return { score: null, note: "Add hobbies or languages" };
  const hobbyScore = hasHobbies ? Math.min(1, 0.3 + shared.length * 0.35) : null;
  // No shared language at all is a real problem; one is enough.
  const langScore = hasLangs ? (langs.length ? 1 : 0) : null;
  const notes = [
    shared.length ? `Both enjoy ${shared.slice(0, 3).join(", ").toLowerCase()}` : hasHobbies ? "No hobbies in common yet" : "",
    hasLangs ? (langs.length ? `Both speak ${langs.slice(0, 2).join(" and ")}` : "No language in common") : "",
  ].filter(Boolean);
  return { score: avg([hobbyScore, langScore]), note: notes.join(" · ") };
}

function typeScore(a: CompatFields, b: CompatFields): number | null {
  const ab = a.pref_community?.length && b.community?.length ? (b.community.some((c) => a.pref_community!.includes(c)) ? 1 : 0) : null;
  const ba = b.pref_community?.length && a.community?.length ? (a.community.some((c) => b.pref_community!.includes(c)) ? 1 : 0) : null;
  if (ab != null || ba != null) return avg([ab, ba]);
  if (a.community?.length && b.community?.length) return a.community.some((c) => b.community!.includes(c)) ? 1 : 0.6;
  return null;
}

/**
 * How well two people fit, from what's filled in. Each part is scored 0–1; the
 * percentage is a weighted average of the parts that are known, so missing details
 * neither help nor hurt.
 */
export function compatibility(a: CompatFields, b: CompatFields, today = new Date()): Compat {
  const ageA = ageOf(a, today);
  const ageB = ageOf(b, today);
  const ageScore = avg([ageWish(a, b, today), ageWish(b, a, today)]);
  const gap = ageA && ageB ? Math.abs(ageA.age - ageB.age) : null;
  const loc = location(a, b);
  const lk = looks(a, b);
  const cm = common(a, b);
  const t = typeScore(a, b);
  const parts: Part[] = [
    {
      key: "age",
      label: "Age",
      score: ageScore,
      note:
        gap == null
          ? "Need both ages"
          : `${gap === 0 ? "Same age" : `${gap} year${gap === 1 ? "" : "s"} apart`}${ageScore == null ? "" : ageScore === 1 ? ", fits both wishes" : ageScore === 0 ? ", outside both wishes" : ", fits one wish"}`,
    },
    {
      key: "religious",
      label: "Religious level",
      score: level(a.religious_level, b.religious_level, a.pref_religious, b.pref_religious),
      note: a.religious_level && b.religious_level ? (a.religious_level === b.religious_level ? "Same level" : `${Math.abs(a.religious_level - b.religious_level)} step${Math.abs(a.religious_level - b.religious_level) === 1 ? "" : "s"} apart`) : "Need both levels",
    },
    {
      key: "kosher",
      label: "Kosher",
      score: level(a.kosher_level, b.kosher_level, a.pref_kosher, b.pref_kosher),
      note: a.kosher_level && b.kosher_level ? (a.kosher_level === b.kosher_level ? "Same level" : `${Math.abs(a.kosher_level - b.kosher_level)} step${Math.abs(a.kosher_level - b.kosher_level) === 1 ? "" : "s"} apart`) : "Need both levels",
    },
    { key: "location", label: "Distance", score: loc.score, note: loc.note },
    { key: "looks", label: "Physical", score: lk.score, note: lk.note },
    { key: "type", label: "Type", score: t, note: t == null ? "Need both types" : t >= 1 ? "A good fit" : t > 0.5 ? "Different, may be fine" : "Not what they asked for" },
    { key: "common", label: "In common", score: cm.score, note: cm.note },
  ];
  let sum = 0;
  let weight = 0;
  for (const p of parts) {
    if (p.score == null) continue;
    sum += WEIGHTS[p.key] * p.score;
    weight += WEIGHTS[p.key];
  }
  const known = parts.filter((p) => p.score != null).length;
  // Fewer than 3 known parts says too little to give a number.
  return { percent: known >= 3 ? Math.round((sum / weight) * 100) : null, parts, known };
}
