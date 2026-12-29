export const STATUSES = [
  "Available",
  "Redt",
  "Researching",
  "Dating",
  "On hold",
  "Engaged",
  "Married",
  "Withdrawn",
] as const;
export type Status = (typeof STATUSES)[number];

/** Light pill + dark text; readable on the wine background. */
export const STATUS_STYLE: Record<Status, { bg: string; fg: string }> = {
  Available: { bg: "#e3f1e6", fg: "#1f5130" },
  Redt: { bg: "#e4ecf8", fg: "#1e3a68" },
  Researching: { bg: "#ece7f6", fg: "#43306e" },
  Dating: { bg: "#f8ecd6", fg: "#6b4708" },
  "On hold": { bg: "#ececea", fg: "#45464a" },
  Engaged: { bg: "#f3e4ef", fg: "#6a2457" },
  Married: { bg: "#dcefe9", fg: "#134e40" },
  Withdrawn: { bg: "#efe9e4", fg: "#5e5148" },
};

export const RELIGIOUS_LABELS: Record<number, string> = {
  1: "Not religious",
  2: "Traditional",
  3: "Shomer Shabbat",
  4: "Fully religious",
};

export const KOSHER_LABELS: Record<number, string> = {
  1: "Not kosher",
  2: "Kosher in the home",
  3: "Kosher (eats vegetarian out)",
  4: "Chalav Yisrael",
};

/** Stored as the key; shown as the label. */
export const COMMUNITIES = [
  { key: "sephardi", label: "Sephardi" },
  { key: "ashkenazi", label: "Ashkenazi" },
  { key: "mizrachi", label: "Mizrachi" },
  { key: "yemeni", label: "Yemeni" },
  { key: "gruzini", label: "Gruzini" },
  { key: "chareidi", label: "Chareidi" },
  { key: "chabad", label: "Chabad" },
  { key: "other", label: "Other" },
] as const;

export function communityText(keys: string[] | null): string {
  if (!keys?.length) return "";
  return COMMUNITIES.filter((c) => keys.includes(c.key)).map((c) => c.label).join(", ");
}

export type Person = {
  id: string;
  first_name: string;
  surname: string;
  gender: "male" | "female";
  date_of_birth: string | null;
  birth_year: number | null;
  approx_age: number | null;
  country: string | null;
  city: string | null;
  area: string | null;
  height_cm: number | null;
  religious_level: number | null;
  kosher_level: number | null;
  community: string[] | null;
  status: Status;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  linkedin: string | null;
  /** Old fixed age range; replaced by the gap below, kept only so older profiles still read. */
  pref_age_min: number | null;
  pref_age_max: number | null;
  /** Age gap from their own age: up to this many years younger / older. null = no limit that side. */
  pref_age_younger: number | null;
  pref_age_older: number | null;
  pref_religious: number[] | null;
  pref_kosher: number[] | null;
  pref_community: string[] | null;
  pref_countries: string[] | null;
  pref_anywhere: boolean;
  pref_hair: string[] | null;
  /** 1 (not important) to 10 (very important). */
  looks_importance: number | null;
  /** Top 5 traits they're looking for, most important first. */
  pref_traits: string[] | null;
  /** Shortest they'd go for, in cm (a minimum, not their ideal). */
  pref_height_min: number | null;
  /** Languages their partner needs to speak. */
  pref_languages: string[] | null;
  turn_ons: string | null;
  turn_offs: string | null;
  /** What was missing on dates before. */
  missed_before: string | null;
  occupation: string | null;
  /** What and where they studied (degree, seminary, yeshiva, courses). */
  education: string | null;
  /** Past jobs, studies and experience. */
  career_history: string | null;
  hobbies: string[] | null;
  /** More about their hobbies, in their own words. */
  hobbies_more: string | null;
  /** Top 5 personality traits, most defining first. */
  traits: string[] | null;
  birthplace: string | null;
  nationality: string | null;
  /** How many children they have; 0 = none, null = not asked. */
  kids: number | null;
  wants_kids: "yes" | "maybe" | "no" | null;
  smokes: boolean | null;
  /** Liora's private "Gold" marker. Never on forms, shared profiles or links. */
  gold: boolean;
  languages: Language[] | null;
  origins: string | null;
  can_relocate: "yes" | "maybe" | "no" | null;
  hair: string | null;
  contact_who: "single" | "mother" | "father" | "other" | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  description: string | null;
  looking_for: string | null;
  private_notes: string | null;
  /** What they told Liora privately on their form. Never shared with a match. */
  for_liora: string | null;
  photo_path: string | null;
  /** All photos, main first. photo_path always mirrors the first one. */
  photo_paths: string[] | null;
  /** Private link for them to update their own form (see UpdateLinkCard). */
  edit_token: string | null;
  edit_token_at: string | null;
  created_at: string;
  updated_at: string;
};

export const HAIR = [
  { key: "blonde", label: "Blonde" },
  { key: "light_brown", label: "Light brown" },
  { key: "brunette", label: "Brunette" },
  { key: "dark", label: "Dark / black" },
  { key: "red", label: "Red" },
  { key: "other", label: "Other" },
] as const;

export function hairText(key: string | null | undefined): string {
  return HAIR.find((h) => h.key === key)?.label ?? "";
}

export const LANGUAGE_LEVELS = [
  { key: "native", label: "Mother tongue" },
  { key: "fluent", label: "Fluent" },
  { key: "ok", label: "OK" },
] as const;
export type Language = { name: string; level: (typeof LANGUAGE_LEVELS)[number]["key"] };

export const COMMON_LANGUAGES = [
  "English", "Hebrew", "French", "Spanish", "Russian", "Arabic", "Yiddish", "Italian", "Portuguese", "German",
  "Dutch", "Farsi", "Georgian", "Amharic", "Hungarian", "Polish", "Romanian", "Turkish", "Ukrainian", "Greek",
];

export function languagesText(langs: Language[] | null | undefined): string {
  if (!langs?.length) return "";
  return langs
    .filter((l) => l.name.trim())
    .map((l) => `${l.name} (${LANGUAGE_LEVELS.find((x) => x.key === l.level)?.label ?? l.level})`)
    .join(", ");
}

export const COMMON_HOBBIES = [
  "Gym", "Running", "Football", "Tennis", "Swimming", "Hiking", "Yoga", "Dancing",
  "Cooking", "Baking", "Hosting", "Travel", "Reading", "Torah learning", "Music", "Singing",
  "Art", "Photography", "Films and TV", "Theatre", "Volunteering", "Fashion", "Gaming", "Nature",
];

export const RELOCATE_LABELS: Record<"yes" | "maybe" | "no", string> = {
  yes: "Yes",
  maybe: "Maybe",
  no: "No",
};

/** Up to five non-empty, trimmed, distinct entries, in order, or null. */
export function cleanTraits(v: string[] | null | undefined): string[] | null {
  const t = [...new Set((v ?? []).map((x) => x.trim()).filter(Boolean))].slice(0, 5);
  return t.length ? t : null;
}

/** The personality traits people pick from, in the order shown. */
export const TRAITS = [
  "Kind-hearted", "Funny", "Playful", "Family-oriented", "Intelligent", "Emotionally intelligent", "Ambitious",
  "Sociable", "Calm", "Easy-going", "Outgoing", "Caring", "Affectionate", "Generous", "Elegant", "Confident",
  "Romantic", "Humble", "Sensitive", "Open-minded", "Curious", "Traditional", "Adventurous", "Spontaneous",
  "Mature", "Responsible", "Optimistic", "Independent",
];

export const WANTS_KIDS_LABELS: Record<"yes" | "maybe" | "no", string> = {
  yes: "Yes",
  maybe: "Maybe / open",
  no: "No",
};

export function kidsText(n: number | null | undefined): string {
  if (n == null) return "";
  return n === 0 ? "No children" : n === 1 ? "1 child" : `${n} children`;
}

/** Why an idea didn't go ahead, to learn what each person really wants. */
export const REJECT_REASONS = [
  "Not attracted", "Too far away", "Age", "Height", "Religious level", "Background / family",
  "Work or studies", "Personality", "Not ready", "Dating someone else", "Other",
];

/** One end of an age gap: -3 = "3 younger", 0 = "same age", 5 = "5 older". */
export function gapEnd(v: number): string {
  return v < 0 ? `${-v} younger` : v === 0 ? "same age" : `${v} older`;
}

/**
 * Age gap from their own age. younger = how many years younger at most (negative = must be older);
 * older = how many years older at most. null = no limit that side.
 */
export function ageGapText(younger: number | null, older: number | null): string {
  if (younger == null && older == null) return "No preference";
  return `${younger == null ? "Any younger" : gapEnd(-younger)} to ${older == null ? "any older" : gapEnd(older)}`;
}

export const COUNTRIES = [
  "United Kingdom",
  "Israel",
  "United States",
  "Canada",
  "Belgium",
  "France",
  "Netherlands",
  "Switzerland",
  "Monaco",
  "Italy",
  "Spain",
  "Luxembourg",
  "Germany",
  "Austria",
  "South Africa",
  "Australia",
  "Argentina",
  "Mexico",
  "Other",
];

export type Idea = {
  id: string;
  person_a: string | null;
  person_b: string | null;
  note: string | null;
  archived: boolean;
  created_at: string;
  /** Set when it didn't go ahead: who said no. */
  rejected_by: "a" | "b" | "both" | null;
  reject_reasons: string[] | null;
  reject_note: string | null;
};

/** Age from whichever of date of birth / birth year / approximate age is set. */
export function ageOf(
  p: Pick<Person, "date_of_birth" | "birth_year" | "approx_age">,
  today = new Date(),
): { age: number; approx: boolean } | null {
  if (p.date_of_birth) {
    const d = new Date(p.date_of_birth + "T00:00:00");
    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
    return { age, approx: false };
  }
  if (p.birth_year) return { age: today.getFullYear() - p.birth_year, approx: true };
  if (p.approx_age) return { age: p.approx_age, approx: true };
  return null;
}

export function ageText(p: Pick<Person, "date_of_birth" | "birth_year" | "approx_age">): string {
  const a = ageOf(p);
  if (!a) return "";
  return a.approx ? `c. ${a.age}` : String(a.age);
}

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const totalIn = Math.round(cm / 2.54);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
}

export function ftInToCm(ft: number, inch: number): number {
  return Math.round((ft * 12 + inch) * 2.54);
}

export function heightText(cm: number | null): string {
  if (!cm) return "";
  const { ft, inch } = cmToFtIn(cm);
  return `${cm} cm · ${ft}ft ${inch}in`;
}

/** Digits only, with country code, for tel: and wa.me links. */
export function phoneDigits(phone: string): string {
  return phone.replace(/\(0\)/g, "").replace(/[^\d+]/g, "").replace(/^00/, "+").replace(/^\+/, "");
}

export function fullName(p: Pick<Person, "first_name" | "surname">): string {
  return `${p.first_name} ${p.surname}`.trim();
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const cols = Object.keys(rows[0]);
  return [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\r\n");
}

/** Accepts "@name", "name" or a full instagram.com link; returns the bare handle. */
export function cleanInstagram(v: string): string {
  return v
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
}

export function instagramUrl(handle: string): string {
  return `https://www.instagram.com/${encodeURIComponent(cleanInstagram(handle))}/`;
}

/** Accepts a full LinkedIn link or just the profile name from linkedin.com/in/<name>. */
export function linkedinUrl(v: string): string {
  const t = v.trim();
  if (/linkedin\.com\//i.test(t)) return /^https?:\/\//i.test(t) ? t : `https://${t.replace(/^\/+/, "")}`;
  return `https://www.linkedin.com/in/${encodeURIComponent(t.replace(/^@/, ""))}/`;
}

/** Western star sign from a full date of birth ("YYYY-MM-DD"). Needs the day, so year-only gives nothing. */
const ZODIAC: { name: string; symbol: string; from: [number, number] }[] = [
  { name: "Capricorn", symbol: "♑", from: [1, 1] },
  { name: "Aquarius", symbol: "♒", from: [1, 20] },
  { name: "Pisces", symbol: "♓", from: [2, 19] },
  { name: "Aries", symbol: "♈", from: [3, 21] },
  { name: "Taurus", symbol: "♉", from: [4, 20] },
  { name: "Gemini", symbol: "♊", from: [5, 21] },
  { name: "Cancer", symbol: "♋", from: [6, 21] },
  { name: "Leo", symbol: "♌", from: [7, 23] },
  { name: "Virgo", symbol: "♍", from: [8, 23] },
  { name: "Libra", symbol: "♎", from: [9, 23] },
  { name: "Scorpio", symbol: "♏", from: [10, 23] },
  { name: "Sagittarius", symbol: "♐", from: [11, 22] },
  { name: "Capricorn", symbol: "♑", from: [12, 22] },
];

export function zodiacOf(dob: string | null | undefined): { name: string; symbol: string } | null {
  const m = dob?.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[1]);
  const day = Number(m[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  let sign = ZODIAC[0];
  for (const z of ZODIAC) if (month > z.from[0] || (month === z.from[0] && day >= z.from[1])) sign = z;
  return { name: sign.name, symbol: sign.symbol };
}
