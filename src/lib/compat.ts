import { ageOf, hairText, zodiacOf, type Person } from "./people";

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
  | "pref_height_min"
  | "pref_languages"
  | "traits"
  | "pref_traits"
  | "kids"
  | "wants_kids"
  | "smokes"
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
  family: 10,
  personality: 8,
  type: 8,
  common: 7,
  stars: 5,
};

/** Liora's star sign pairings. Any pair not listed (including the same sign) is neutral. */
const STARS: Record<string, { best: string[]; good: string[]; hard: string[] }> = {
  Aries: { best: ["Leo", "Sagittarius"], good: ["Gemini", "Aquarius"], hard: ["Cancer", "Capricorn"] },
  Taurus: { best: ["Virgo", "Capricorn"], good: ["Cancer", "Pisces"], hard: ["Leo", "Aquarius"] },
  Gemini: { best: ["Libra", "Aquarius"], good: ["Aries", "Leo"], hard: ["Virgo", "Pisces"] },
  Cancer: { best: ["Scorpio", "Pisces"], good: ["Taurus", "Virgo"], hard: ["Aries", "Libra"] },
  Leo: { best: ["Aries", "Sagittarius"], good: ["Gemini", "Libra"], hard: ["Taurus", "Scorpio"] },
  Virgo: { best: ["Taurus", "Capricorn"], good: ["Cancer", "Scorpio"], hard: ["Gemini", "Sagittarius"] },
  Libra: { best: ["Gemini", "Aquarius"], good: ["Leo", "Sagittarius"], hard: ["Cancer", "Capricorn"] },
  Scorpio: { best: ["Cancer", "Pisces"], good: ["Virgo", "Capricorn"], hard: ["Leo", "Aquarius"] },
  Sagittarius: { best: ["Aries", "Leo"], good: ["Libra", "Aquarius"], hard: ["Virgo", "Pisces"] },
  Capricorn: { best: ["Taurus", "Virgo"], good: ["Scorpio", "Pisces"], hard: ["Aries", "Libra"] },
  Aquarius: { best: ["Gemini", "Libra"], good: ["Aries", "Sagittarius"], hard: ["Taurus", "Scorpio"] },
  Pisces: { best: ["Cancer", "Scorpio"], good: ["Taurus", "Capricorn"], hard: ["Gemini", "Sagittarius"] },
};

/** Star sign fit; needs both full dates of birth. */
export function stars(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  const sa = zodiacOf(a.date_of_birth);
  const sb = zodiacOf(b.date_of_birth);
  if (!sa || !sb) return { score: null, note: "Needs both full dates of birth" };
  const pair = `${sa.symbol} ${sa.name} and ${sb.symbol} ${sb.name}`;
  const fit = (x: string, y: string) => {
    const t = STARS[x];
    return t.best.includes(y) ? "best" : t.good.includes(y) ? "good" : t.hard.includes(y) ? "hard" : null;
  };
  const f = fit(sa.name, sb.name) ?? fit(sb.name, sa.name);
  if (f === "best") return { score: 1, note: `${pair}: best match` };
  if (f === "good") return { score: 0.75, note: `${pair}: compatible` };
  if (f === "hard") return { score: 0.2, note: `${pair}: challenging` };
  return { score: 0.5, note: `${pair}: neutral` };
}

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

/** Explains a level score, including when only one level is filled in but it fits a wish. */
function levelNote(x: number | null, y: number | null, a: CompatFields, b: CompatFields, wish: "pref_religious" | "pref_kosher"): string {
  if (x && y) return x === y ? "Same level" : `${Math.abs(x - y)} step${Math.abs(x - y) === 1 ? "" : "s"} apart`;
  const fits = (me: CompatFields, lvl: number | null) => (me[wish]?.length && lvl != null ? me[wish]!.includes(lvl) : null);
  const ab = fits(a, y);
  const ba = fits(b, x);
  if (ab == null && ba == null) return "Need both levels";
  const missing = x ? b.first_name : a.first_name;
  return `${ab === false || ba === false ? "Outside what they're looking for" : "Fits what they're looking for"} · add ${missing}'s level`;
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
  Italy: [41.9, 12.5], // Rome
  Spain: [40.42, -3.7], // Madrid
  Luxembourg: [49.61, 6.13],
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

/** Tall enough for `me`'s minimum? A couple of cm short is close, not a no. */
function tallEnough(me: CompatFields, them: CompatFields): number | null {
  if (!me.pref_height_min || !them.height_cm) return null;
  const short = me.pref_height_min - them.height_cm;
  return short <= 0 ? 1 : short <= 2 ? 0.5 : 0;
}

function looks(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  const ab = a.pref_hair?.length && b.hair ? (a.pref_hair.includes(b.hair) ? 1 : 0) : null;
  const ba = b.pref_hair?.length && a.hair ? (b.pref_hair.includes(a.hair) ? 1 : 0) : null;
  const hab = tallEnough(a, b);
  const hba = tallEnough(b, a);
  // Him taller than her is a plus; the same height is fine; her taller counts against.
  const man = a.gender === "male" ? a : b.gender === "male" ? b : null;
  const woman = man === a ? b : man === b ? a : null;
  const taller =
    man && woman && man.height_cm && woman.height_cm ? (man.height_cm > woman.height_cm ? 1 : man.height_cm === woman.height_cm ? 0.6 : 0.2) : null;
  const score = avg([ab, ba, hab, hba, taller]);
  const notes: string[] = [];
  if (hab === 0) notes.push(`${b.first_name} is under ${a.first_name}'s minimum height`);
  if (hba === 0) notes.push(`${a.first_name} is under ${b.first_name}'s minimum height`);
  if (hab === 0.5 || hba === 0.5) notes.push("Just under a minimum height");
  if (ab === 1) notes.push(`${b.first_name} is ${a.first_name}'s type`);
  if (ab === 0) notes.push(`${a.first_name} prefers other than ${hairText(b.hair).toLowerCase()} hair`);
  if (ba === 1) notes.push(`${a.first_name} is ${b.first_name}'s type`);
  if (ba === 0) notes.push(`${b.first_name} prefers other than ${hairText(a.hair).toLowerCase()} hair`);
  if (a.height_cm && b.height_cm) {
    const d = Math.abs(a.height_cm - b.height_cm);
    const tallest = a.height_cm > b.height_cm ? a : b;
    notes.push(d === 0 ? "Same height" : `${tallest.first_name} is ${d} cm taller`);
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
  // A language someone said their partner must speak.
  const needs = (me: CompatFields, them: CompatFields) => {
    if (!me.pref_languages?.length || !them.languages?.length) return null;
    const speaks = lower(them.languages.map((l) => l.name));
    return me.pref_languages.some((l) => speaks.has(l.trim().toLowerCase())) ? 1 : 0;
  };
  const nab = needs(a, b);
  const nba = needs(b, a);
  if (!hasHobbies && !hasLangs) return { score: null, note: "Add hobbies or languages" };
  const hobbyScore = hasHobbies ? Math.min(1, 0.3 + shared.length * 0.35) : null;
  // No shared language at all is a real problem; one is enough. A required language that's missing counts too.
  const langScore = hasLangs ? Math.min(langs.length ? 1 : 0, ...[nab, nba].filter((x): x is number => x != null)) : null;
  const missing = [
    nab === 0 ? `${b.first_name} doesn't speak ${a.first_name}'s must-have language` : "",
    nba === 0 ? `${a.first_name} doesn't speak ${b.first_name}'s must-have language` : "",
  ];
  const notes = [
    shared.length ? `Both enjoy ${shared.slice(0, 3).join(", ").toLowerCase()}` : hasHobbies ? "No hobbies in common yet" : "",
    hasLangs ? (langs.length ? `Both speak ${langs.slice(0, 2).join(" and ")}` : "No language in common") : "",
    ...missing,
  ].filter(Boolean);
  return { score: avg([hobbyScore, langScore]), note: notes.join(" · ") };
}

/** How many of the traits `me` wants most does `them` have? The higher up the list, the more it counts. */
function traitsWanted(me: CompatFields, them: CompatFields): { score: number | null; hits: string[] } {
  if (!me.pref_traits?.length || !them.traits?.length) return { score: null, hits: [] };
  const has = new Set(them.traits.map((t) => t.trim().toLowerCase()));
  let got = 0;
  const hits: string[] = [];
  me.pref_traits.forEach((t, i) => {
    if (has.has(t.trim().toLowerCase())) {
      got += 5 - Math.min(i, 4);
      hits.push(t);
    }
  });
  return { score: Math.min(1, 0.2 + got / 8), hits };
}

function personality(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  const ab = traitsWanted(a, b);
  const ba = traitsWanted(b, a);
  const score = avg([ab.score, ba.score]);
  if (score == null) return { score: null, note: "Add top traits on both" };
  const notes = [
    ab.score != null ? (ab.hits.length ? `${b.first_name} is ${ab.hits.slice(0, 2).join(" and ").toLowerCase()}, as ${a.first_name} wants` : `${b.first_name} has none of ${a.first_name}'s top traits`) : "",
    ba.score != null ? (ba.hits.length ? `${a.first_name} is ${ba.hits.slice(0, 2).join(" and ").toLowerCase()}, as ${b.first_name} wants` : `${a.first_name} has none of ${b.first_name}'s top traits`) : "",
  ].filter(Boolean);
  return { score, note: notes.join(" · ") };
}

const KIDS_FIT: Record<string, number> = { "yes|yes": 1, "no|no": 1, "maybe|maybe": 0.8, "maybe|yes": 0.7, "maybe|no": 0.6, "no|yes": 0 };

function family(a: CompatFields, b: CompatFields): { score: number | null; note: string } {
  const notes: string[] = [];
  let kids: number | null = null;
  if (a.wants_kids && b.wants_kids) {
    kids = KIDS_FIT[[a.wants_kids, b.wants_kids].sort().join("|")] ?? null;
    notes.push(kids === 1 ? (a.wants_kids === "no" ? "Neither wants children" : "Both want children") : kids === 0 ? "Different on wanting children" : "Open on children");
  }
  let smoke: number | null = null;
  if (a.smokes != null && b.smokes != null) {
    smoke = a.smokes === b.smokes ? 1 : 0.3;
    notes.push(a.smokes === b.smokes ? (a.smokes ? "Both smoke" : "Neither smokes") : `${a.smokes ? a.first_name : b.first_name} smokes, ${a.smokes ? b.first_name : a.first_name} doesn't`);
  }
  const has = [a, b].filter((p) => p.kids != null && p.kids > 0).map((p) => p.first_name);
  if (has.length) notes.push(`${has.join(" and ")} ${has.length > 1 ? "have" : "has"} children`);
  // Wanting children counts for more than smoking.
  const score = kids != null && smoke != null ? kids * 0.7 + smoke * 0.3 : (kids ?? smoke);
  return { score, note: notes.join(" · ") || "Add children and smoking" };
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
  const fam = family(a, b);
  const pers = personality(a, b);
  const st = stars(a, b);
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
      note: levelNote(a.religious_level, b.religious_level, a, b, "pref_religious"),
    },
    {
      key: "kosher",
      label: "Kosher",
      score: level(a.kosher_level, b.kosher_level, a.pref_kosher, b.pref_kosher),
      note: levelNote(a.kosher_level, b.kosher_level, a, b, "pref_kosher"),
    },
    { key: "location", label: "Distance", score: loc.score, note: loc.note },
    { key: "looks", label: "Physical", score: lk.score, note: lk.note },
    { key: "family", label: "Children and lifestyle", score: fam.score, note: fam.note },
    { key: "personality", label: "Personality", score: pers.score, note: pers.note },
    { key: "type", label: "Jewish community", score: t, note: t == null ? "Need both communities" : t >= 1 ? "A good fit" : t > 0.5 ? "Different, may be fine" : "Not what they asked for" },
    { key: "common", label: "In common", score: cm.score, note: cm.note },
    { key: "stars", label: "Star signs", score: st.score, note: st.note },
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
