"use client";

import {
  ChipPicker,
  Choice,
  Field,
  HairPicker,
  KidsPicker,
  LanguagesPicker,
  MinHeight,
  PickList,
  RankedPicker,
  RelocatePicker,
  ScaleSlider,
} from "@/components/FormBits";
import { COMMON_HOBBIES, COMMON_LANGUAGES, HAIR, TRAITS, WANTS_KIDS_LABELS, type Person } from "@/lib/people";

// The newer profile questions, shared by Liora's own form and the public "By Liora" form.

type AboutKeys = "traits" | "languages" | "can_relocate" | "hair" | "kids" | "wants_kids" | "smokes";
type LookingKeys =
  | "looks_importance"
  | "pref_hair"
  | "pref_traits"
  | "pref_height_min"
  | "pref_languages"
  | "turn_ons"
  | "turn_offs"
  | "missed_before";

type Setter<K extends keyof Person> = <T extends K>(
  key: T,
  value: Person[T],
) => void;

export function AboutExtras({
  v,
  set,
  you = false,
}: {
  v: Pick<Person, AboutKeys>;
  set: Setter<AboutKeys>;
  /** true on the public form ("you"), false in Liora's app ("they"). */
  you?: boolean;
}) {
  return (
    <>
      <RankedPicker
        id="traits"
        legend={you ? "Your top 5 personality traits" : "Top 5 personality traits"}
        hint={
          you
            ? "Pick 5, starting with the one that represents you the most."
            : "Pick 5, starting with the one that represents them the most."
        }
        options={TRAITS}
        value={v.traits}
        onChange={(t) => set("traits", t)}
      />
      <LanguagesPicker
        value={v.languages}
        onChange={(l) => set("languages", l)}
        legend={you ? "Languages you speak" : "Languages"}
      />
      <RelocatePicker
        value={v.can_relocate}
        onChange={(r) => set("can_relocate", r)}
        legend={you ? "Could you move country?" : "Could they move country?"}
      />
      <HairPicker
        value={v.hair}
        onChange={(h) => set("hair", h)}
        legend={you ? "Your hair colour" : "Hair colour"}
      />
      <KidsPicker value={v.kids} onChange={(n) => set("kids", n)} you={you} />
      <Choice
        legend={you ? "Do you want children in the future?" : "Do they want children in the future?"}
        options={(Object.keys(WANTS_KIDS_LABELS) as ("yes" | "maybe" | "no")[]).map((k) => ({ value: k, label: WANTS_KIDS_LABELS[k] }))}
        value={v.wants_kids}
        onChange={(w) => set("wants_kids", w)}
      />
      <Choice
        legend={you ? "Do you smoke?" : "Do they smoke?"}
        options={[
          { value: true, label: "Yes" },
          { value: false, label: "No" },
        ]}
        value={v.smokes}
        onChange={(x) => set("smokes", x)}
      />
    </>
  );
}

/** Family origins, where they were born and nationality; sits under the community type in Basics. */
export function OriginsField({
  v,
  set,
  you = false,
}: {
  v: Pick<Person, "origins" | "birthplace" | "nationality">;
  set: Setter<"origins" | "birthplace" | "nationality">;
  you?: boolean;
}) {
  return (
    <>
    <Field label={you ? "Where were you born?" : "Where they were born"} hint="City and country, e.g. Paris, France.">
      <input
        id="birthplace"
        className="field"
        maxLength={120}
        autoCapitalize="words"
        value={v.birthplace ?? ""}
        onChange={(e) => set("birthplace", e.target.value || null)}
      />
    </Field>
    <Field label={you ? "Your nationality" : "Nationality"} hint="All that apply, e.g. British and French.">
      <input
        id="nationality"
        className="field"
        maxLength={120}
        autoCapitalize="words"
        value={v.nationality ?? ""}
        onChange={(e) => set("nationality", e.target.value || null)}
      />
    </Field>
    <Field
      label={you ? "Your family's origins" : "Origins"}
      hint="e.g. Moroccan, Polish, Iraqi."
    >
      <input
        id="origins"
        className="field"
        maxLength={120}
        autoCapitalize="words"
        value={v.origins ?? ""}
        onChange={(e) => set("origins", e.target.value || null)}
      />
    </Field>
    </>
  );
}

type WorkKeys = "occupation" | "education" | "career_history";

export function WorkFields({
  v,
  set,
  you = false,
}: {
  v: Pick<Person, WorkKeys>;
  set: Setter<WorkKeys>;
  you?: boolean;
}) {
  return (
    <>
      <Field
        label={you ? "What do you do now?" : "What they do now"}
        hint="Job, studies or learning, and where."
      >
        <input
          id="occupation"
          className="field"
          maxLength={120}
          autoCapitalize="sentences"
          placeholder="e.g. Junior doctor at the Royal Free"
          value={v.occupation ?? ""}
          onChange={(e) => set("occupation", e.target.value || null)}
        />
      </Field>
      <Field
        label={you ? "What have you studied?" : "Studies"}
        hint="Degrees, seminary or yeshiva, courses."
      >
        <textarea
          id="education"
          rows={3}
          className="field"
          maxLength={600}
          placeholder="e.g. Law at Leeds, a year in seminary in Jerusalem"
          value={v.education ?? ""}
          onChange={(e) => set("education", e.target.value || null)}
        />
      </Field>
      <Field
        label={you ? "Your work so far" : "Work history"}
        hint="Past jobs, roles and experience."
      >
        <textarea
          id="career_history"
          rows={4}
          className="field"
          maxLength={1200}
          placeholder="e.g. Two years in marketing, then retrained as a teacher"
          value={v.career_history ?? ""}
          onChange={(e) => set("career_history", e.target.value || null)}
        />
      </Field>
    </>
  );
}

type HobbyKeys = "hobbies";

export function HobbyFields({
  v,
  set,
  you = false,
}: {
  v: Pick<Person, HobbyKeys>;
  set: Setter<HobbyKeys>;
  you?: boolean;
}) {
  return (
    <PickList
      id="hobbies"
      legend={you ? "What do you enjoy?" : "What they enjoy"}
      options={COMMON_HOBBIES}
      value={v.hobbies}
      onChange={(h) => set("hobbies", h)}
      allowOther
      addLabel="Add a hobby"
    />
  );
}

export function LookingExtras({
  v,
  set,
  you = false,
}: {
  v: Pick<Person, LookingKeys>;
  set: Setter<LookingKeys>;
  you?: boolean;
}) {
  return (
    <>
      <RankedPicker
        id="pref_traits"
        legend={you ? "The 5 traits that matter most to you in a partner" : "Top 5 traits they're looking for"}
        hint="Pick 5, starting with the most important."
        options={TRAITS}
        value={v.pref_traits}
        onChange={(t) => set("pref_traits", t)}
      />
      <MinHeight
        label={you ? "Minimum height (not your ideal height)" : "Minimum height (not their ideal height)"}
        value={v.pref_height_min}
        onChange={(n) => set("pref_height_min", n)}
      />
      <PickList
        id="pref_languages"
        legend={you ? "Does your partner need to speak a specific language?" : "Languages their partner needs to speak"}
        hint={v.pref_languages?.length ? "Their partner should speak at least one of these." : "None added = any language is fine."}
        options={COMMON_LANGUAGES}
        value={v.pref_languages}
        onChange={(l) => set("pref_languages", l)}
        max={10}
        allowOther
        addLabel="Add a language"
      />
      <ScaleSlider
        id="looks_importance"
        label={
          you
            ? "How important are looks to you?"
            : "How important looks are to them"
        }
        low="Not important"
        high="Very"
        value={v.looks_importance}
        onChange={(n) => set("looks_importance", n)}
      />
      <ChipPicker
        legend={you ? "Your type: hair colour" : "Their type: hair colour"}
        options={HAIR.filter((h) => h.key !== "other").map((h) => ({
          value: h.key as string,
          label: h.label,
        }))}
        value={v.pref_hair}
        onChange={(h) => set("pref_hair", h)}
      />
      <Field
        label={you ? "What makes you instantly attracted to someone?" : "Physical turn-ons: what instantly attracts them"}
        hint="Optional."
      >
        <textarea
          id="turn_ons"
          rows={3}
          className="field"
          maxLength={600}
          placeholder="e.g. A big smile, well dressed, tall"
          value={v.turn_ons ?? ""}
          onChange={(e) => set("turn_ons", e.target.value || null)}
        />
      </Field>
      <Field label={you ? "Any specific physical turn-offs?" : "Physical turn-offs"} hint="Optional.">
        <textarea
          id="turn_offs"
          rows={3}
          className="field"
          maxLength={600}
          value={v.turn_offs ?? ""}
          onChange={(e) => set("turn_offs", e.target.value || null)}
        />
      </Field>
      <Field
        label={
          you
            ? "Was something missing on your previous dates? If yes, what?"
            : "What was missing on their previous dates"
        }
        hint="Optional."
      >
        <textarea
          id="missed_before"
          rows={3}
          className="field"
          maxLength={800}
          value={v.missed_before ?? ""}
          onChange={(e) => set("missed_before", e.target.value || null)}
        />
      </Field>
    </>
  );
}
