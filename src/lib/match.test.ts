// npm test
import assert from "node:assert/strict";
import { findMatches } from "./match";

const today = new Date("2026-11-16T12:00:00");
const base = { status: "Available", date_of_birth: null, birth_year: null, approx_age: null, country: null, religious_level: null, kosher_level: null, community: null,
  pref_age_min: null, pref_age_max: null, pref_age_younger: null, pref_age_older: null, hair: null, pref_hair: null, pref_religious: null, pref_kosher: null, pref_community: null, pref_countries: null, pref_anywhere: false };
const P = (o) => ({ ...base, ...o });

const sarah = P({ id: "s", gender: "female", approx_age: 27, country: "United Kingdom", religious_level: 3, kosher_level: 4, community: ["ashkenazi"],
  pref_age_min: 26, pref_age_max: 32, pref_religious: [3, 4], pref_kosher: [3, 4], pref_countries: ["United Kingdom", "Israel"] });
const good = P({ id: "g", gender: "male", approx_age: 29, country: "Israel", religious_level: 4, kosher_level: 4, pref_anywhere: true, pref_religious: [3, 4] });
const tooOld = P({ id: "o", gender: "male", approx_age: 40, country: "Israel", religious_level: 4 });
const wrongWay = P({ id: "w", gender: "male", approx_age: 28, country: "Israel", religious_level: 4, pref_religious: [1] }); // he wants not religious
const unknownMan = P({ id: "u", gender: "male" }); // nothing known: kept, all unknown
const dating = P({ id: "d", gender: "male", status: "Dating", approx_age: 29 });
const woman = P({ id: "x", gender: "female", approx_age: 28 });
const farAway = P({ id: "f", gender: "male", approx_age: 28, country: "Canada" });

const m = findMatches(sarah, [sarah, good, tooOld, wrongWay, unknownMan, dating, woman, farAway], today);
assert.deepEqual(m.map((x) => x.person.id), ["g", "u"]);
assert.equal(m[0].result.age, "unknown"); // he gave no age preference, so it can't be confirmed both ways
assert.equal(m[0].result.religious, "yes");
assert.equal(m[0].result.location, "yes");
assert.equal(m[0].result.type, "unknown");
assert.equal(m[1].fits, 0);
// approximate age gets a year's grace: 33 (approx) vs max 32 is still ok
assert.equal(findMatches(sarah, [P({ id: "a", gender: "male", approx_age: 33 })], today).length, 1);
assert.equal(findMatches(sarah, [P({ id: "a", gender: "male", date_of_birth: "1992-01-01" })], today).length, 0); // exactly 34
const onHold = P({ id: "h", gender: "male", status: "On hold", approx_age: 28 });
assert.equal(findMatches(sarah, [onHold], today).length, 1);
assert.equal(findMatches(sarah, [onHold], today, { excludeOnHold: true }).length, 0);
// Age gap follows their own age: Rachel is 30 and wants up to 2 younger, 5 older (28–35).
const rachel = P({ id: "r", gender: "female", date_of_birth: "1996-06-01", pref_age_younger: 2, pref_age_older: 5 });
assert.equal(findMatches(rachel, [P({ id: "a", gender: "male", approx_age: 35 })], today).length, 1);
assert.equal(findMatches(rachel, [P({ id: "a", gender: "male", date_of_birth: "1990-01-01" })], today).length, 0); // 36
assert.equal(findMatches(rachel, [P({ id: "a", gender: "male", date_of_birth: "1999-01-01" })], today).length, 0); // 27
// Five years later the gap moves with her (35: 33–40), so a man who is now 38 still fits.
assert.equal(findMatches(rachel, [P({ id: "a", gender: "male", date_of_birth: "1993-06-01" })], new Date("2031-11-16T12:00:00")).length, 1);
// A fixed 28–35 range would have wrongly ruled him out by then.
assert.equal(findMatches(P({ ...rachel, pref_age_younger: null, pref_age_older: null, pref_age_min: 28, pref_age_max: 35 }), [P({ id: "a", gender: "male", date_of_birth: "1993-06-01" })], new Date("2031-11-16T12:00:00")).length, 0);
// Age gap but her own age unknown: can't say
assert.equal(findMatches(P({ id: "q", gender: "female", pref_age_older: 3 }), [P({ id: "a", gender: "male", approx_age: 30 })], today)[0].result.age, "unknown");
// "At least 2 older, up to 8 older" (younger = -2): she is 30, so 32–38.
const older = P({ id: "o2", gender: "female", date_of_birth: "1996-06-01", pref_age_younger: -2, pref_age_older: 8 });
assert.equal(findMatches(older, [P({ id: "a", gender: "male", date_of_birth: "1995-01-01" })], today).length, 0); // 31
assert.equal(findMatches(older, [P({ id: "a", gender: "male", date_of_birth: "1993-01-01" })], today).length, 1); // 33
// Hair, two-way
const likesBlonde = P({ id: "b", gender: "male", pref_hair: ["blonde"] });
assert.equal(findMatches(likesBlonde, [P({ id: "z", gender: "female", hair: "brunette" })], today).length, 0);
assert.equal(findMatches(likesBlonde, [P({ id: "z", gender: "female", hair: "blonde" })], today)[0].result.hair, "unknown"); // she gave no hair preference

// Minimum height is a must: under it is a no, at or above is a yes.
const shortWish = P({ id: "h", gender: "female", pref_height_min: 180 });
assert.equal(findMatches(shortWish, [P({ id: "t1", gender: "male", height_cm: 175 })], today).length, 0);
assert.equal(findMatches(shortWish, [P({ id: "t2", gender: "male", height_cm: 180 })], today)[0].result.height, "unknown"); // fits her wish; his is not known
// A must-have language
const hebrewWish = P({ id: "l", gender: "female", pref_languages: ["Hebrew"] });
assert.equal(findMatches(hebrewWish, [P({ id: "l1", gender: "male", languages: [{ name: "English", level: "native" }] })], today).length, 0);
assert.equal(findMatches(hebrewWish, [P({ id: "l2", gender: "male", languages: [{ name: "hebrew", level: "ok" }] })], today).length, 1);
console.log("match checks passed");
