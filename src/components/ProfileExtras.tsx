"use client";

import {
  ChipPicker,
  Field,
  HairPicker,
  LanguagesPicker,
  RelocatePicker,
  ScaleSlider,
  TopThree,
} from "@/components/FormBits";
import { useState } from "react";
import { COMMON_HOBBIES, HAIR, type Person } from "@/lib/people";

// The newer profile questions, shared by Liora's own form and the public "By Liora" form.

type AboutKeys = "traits" | "languages" | "can_relocate" | "hair";
type LookingKeys = "looks_importance" | "pref_hair" | "pref_traits";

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
      <TopThree
        id="traits"
        legend={
          you
            ? "Three words that describe you"
            : "Three words that describe them"
        }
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
    </>
  );
}

/** Family origins; sits under the community type in Basics. */
export function OriginsField({
  v,
  set,
  you = false,
}: {
  v: Pick<Person, "origins">;
  set: Setter<"origins">;
  you?: boolean;
}) {
  return (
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
  const [own, setOwn] = useState("");
  const chosen = v.hobbies ?? [];
  const extra = chosen.filter((h) => !COMMON_HOBBIES.includes(h));
  const toggle = (h: string) => {
    const next = chosen.includes(h)
      ? chosen.filter((x) => x !== h)
      : [...chosen, h];
    set("hobbies", next.length ? next : null);
  };
  function addOwn() {
    const h = own.trim().slice(0, 40);
    if (
      h &&
      !chosen.some((x) => x.toLowerCase() === h.toLowerCase()) &&
      chosen.length < 20
    )
      set("hobbies", [...chosen, h]);
    setOwn("");
  }
  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm text-cream-muted">
          {you ? "Tap everything you enjoy" : "Tap everything they enjoy"}
        </legend>
        <div className="flex flex-wrap gap-2">
          {[...COMMON_HOBBIES, ...extra].map((h) => {
            const on = chosen.includes(h);
            return (
              <button
                key={h}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(h)}
                className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${on ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
              >
                {on ? "✓ " : ""}
                {h}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex gap-2">
        <input
          id="hobby_own"
          className="field min-w-0 flex-1"
          maxLength={40}
          autoCapitalize="sentences"
          placeholder="Add another, e.g. Skiing"
          aria-label="Add another hobby"
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addOwn();
            }
          }}
        />
        <button
          type="button"
          onClick={addOwn}
          className="min-h-12 shrink-0 rounded-xl border-2 border-wine-line px-4 font-semibold"
        >
          Add
        </button>
      </div>
    </>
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
      <TopThree
        id="pref_traits"
        legend={
          you
            ? "The 3 traits that matter most to you"
            : "Top 3 traits they're looking for"
        }
        placeholders={[
          "e.g. Kind",
          "e.g. Ambitious",
          "e.g. Good sense of humour",
        ]}
        value={v.pref_traits}
        onChange={(t) => set("pref_traits", t)}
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
    </>
  );
}
