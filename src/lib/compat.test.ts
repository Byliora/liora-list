// npm test
import assert from "node:assert/strict";
import { compatibility } from "./compat";

const today = new Date("2026-12-16T12:00:00");
const base = {
  date_of_birth: null, birth_year: null, approx_age: null, country: null, city: null, height_cm: null, religious_level: null, kosher_level: null,
  community: null, hair: null, can_relocate: null, languages: null, hobbies: null, pref_age_min: null, pref_age_max: null, pref_age_younger: null,
  pref_age_older: null, pref_religious: null, pref_kosher: null, pref_community: null, pref_countries: null, pref_anywhere: false, pref_hair: null,
};
const P = (o) => ({ ...base, ...o });

const sarah = P({ first_name: "Sarah", gender: "female", date_of_birth: "1999-05-02", country: "United Kingdom", city: "Manchester", height_cm: 168,
  religious_level: 3, kosher_level: 4, community: ["ashkenazi"], hair: "blonde", pref_hair: ["dark"], pref_age_younger: 0, pref_age_older: 5,
  languages: [{ name: "English", level: "native" }], hobbies: ["Hiking", "Baking"] });
const daniel = P({ first_name: "Daniel", gender: "male", date_of_birth: "1997-08-14", country: "United Kingdom", city: "Manchester", height_cm: 182,
  religious_level: 3, kosher_level: 4, community: ["ashkenazi"], hair: "dark", pref_hair: ["blonde"], pref_age_younger: 4, pref_age_older: 1,
  languages: [{ name: "English", level: "native" }], hobbies: ["hiking"] });

const good = compatibility(sarah, daniel, today);
assert.ok(good.percent >= 90, `expected a strong match, got ${good.percent}`);
assert.equal(good.parts.find((p) => p.key === "location").note, "Both in Manchester");
assert.match(good.parts.find((p) => p.key === "looks").note, /Daniel is 14 cm taller/);
assert.match(good.parts.find((p) => p.key === "common").note, /Both enjoy hiking/);

const far = compatibility(sarah, { ...daniel, country: "Israel", city: "Tel Aviv", religious_level: 1, kosher_level: 1, hair: "red" }, today);
assert.ok(far.percent < 50, `expected a weak match, got ${far.percent}`);

// Distance follows travel: London–Antwerp is a train ride (55%), London–Israel a 4–6 hour flight (10%).
const loc = (x, y) => compatibility(x, y, today).parts.find((p) => p.key === "location");
const london = P({ first_name: "L", gender: "female", country: "United Kingdom", city: "London" });
assert.equal(loc(london, P({ first_name: "A", gender: "male", country: "Belgium", city: "Antwerp" })).score, 0.55);
assert.match(loc(london, P({ first_name: "A", gender: "male", country: "Belgium", city: "Antwerp" })).note, /about 3\d0 km, a train/);
assert.equal(loc(london, P({ first_name: "T", gender: "male", country: "Israel", city: "Tel Aviv" })).score, 0.1);
assert.equal(loc(london, P({ first_name: "N", gender: "male", country: "United States" })).score, 0.05);
// He'd move: Israel goes from 10% to 45%
assert.ok(Math.abs(loc(london, P({ first_name: "T", gender: "male", country: "Israel", can_relocate: "yes" })).score - 0.45) < 1e-9);
// Almost nothing known: no number
const empty = compatibility(P({ first_name: "A", gender: "female" }), P({ first_name: "B", gender: "male", country: "Israel" }), today);
assert.equal(empty.percent, null);
// Symmetric
assert.equal(compatibility(daniel, sarah, today).percent, good.percent);

// Minimum height, must-have language, top traits, children and smoking
const part = (x, y, k) => compatibility(x, y, today).parts.find((p) => p.key === k);
const tallWish = { ...sarah, pref_height_min: 185 };
assert.match(part(tallWish, daniel, "looks").note, /Daniel is under Sarah's minimum height/);
assert.ok(part(tallWish, daniel, "looks").score < part(sarah, daniel, "looks").score);
const frenchOnly = { ...sarah, pref_languages: ["French"] };
assert.equal(part(frenchOnly, daniel, "common").score <= 0.5, true);
assert.match(part(frenchOnly, daniel, "common").note, /must-have language/);
const kindWish = { ...sarah, pref_traits: ["Kind-hearted", "Funny", "Calm"] };
assert.equal(part(kindWish, { ...daniel, traits: ["Kind-hearted", "Ambitious"] }, "personality").score, 0.2 + 5 / 8);
assert.equal(part(kindWish, { ...daniel, traits: ["Ambitious"] }, "personality").score, 0.2);
assert.equal(part(sarah, daniel, "personality").score, null);
assert.equal(part({ ...sarah, wants_kids: "yes" }, { ...daniel, wants_kids: "no" }, "family").score, 0);
assert.equal(part({ ...sarah, wants_kids: "yes", smokes: false }, { ...daniel, wants_kids: "yes", smokes: false }, "family").score, 1);
assert.match(part({ ...sarah, smokes: false }, { ...daniel, smokes: true }, "family").note, /Daniel smokes, Sarah doesn't/);
// Him taller is a plus, even with no hair details
const her = P({ first_name: "Jo", gender: "female", height_cm: 165 });
const him = P({ first_name: "Sam", gender: "male", height_cm: 177 });
assert.equal(part(her, him, "looks").score, 1);
assert.match(part(her, him, "looks").note, /Sam is 12 cm taller/);
assert.equal(part({ ...her, height_cm: 180 }, him, "looks").score, 0.2);
assert.equal(part({ ...her, height_cm: 177 }, him, "looks").score, 0.6);
// One level missing but it fits a wish: say so, not "Need both levels"
assert.match(part({ ...her, kosher_level: 4 }, { ...him, pref_kosher: [4] }, "kosher").note, /Fits what they're looking for · add Sam's level/);
// Star signs (Liora's table); both need a full date of birth
const sign = (d1, d2) => part(P({ first_name: "A", gender: "female", date_of_birth: d1 }), P({ first_name: "B", gender: "male", date_of_birth: d2 }), "stars");
assert.equal(sign("1999-04-01", "1997-08-01").score, 1); // Aries & Leo
assert.match(sign("1999-04-01", "1997-08-01").note, /best match/);
assert.equal(sign("1999-05-02", "1997-09-01").score, 1); // Taurus & Virgo
assert.equal(sign("1999-04-01", "1997-06-01").score, 0.75); // Aries & Gemini
assert.equal(sign("1999-04-01", "1997-07-01").score, 0.2); // Aries & Cancer
assert.equal(sign("1999-04-01", "1997-04-05").score, 0.5); // both Aries: neutral
assert.equal(part(P({ first_name: "A", gender: "female", birth_year: 1999 }), P({ first_name: "B", gender: "male", date_of_birth: "1997-08-01" }), "stars").score, null);
console.log("compatibility checks passed");
