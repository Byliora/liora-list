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

// Almost nothing known: no number
const empty = compatibility(P({ first_name: "A", gender: "female" }), P({ first_name: "B", gender: "male", country: "Israel" }), today);
assert.equal(empty.percent, null);
// Symmetric
assert.equal(compatibility(daniel, sarah, today).percent, good.percent);
console.log("compatibility checks passed");
