"use client";

import { ChipPicker, Field, HairPicker, LanguagesPicker, RelocatePicker, ScaleSlider, TopThree } from "@/components/FormBits";
import { HAIR, type Person } from "@/lib/people";

// The newer profile questions, shared by Liora's own form and the public "By Liora" form.

type AboutKeys = "occupation" | "traits" | "languages" | "origins" | "can_relocate" | "hair";
type LookingKeys = "looks_importance" | "pref_hair" | "pref_traits";

type Setter<K extends keyof Person> = <T extends K>(key: T, value: Person[T]) => void;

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
      <Field label={you ? "What do you do at the moment?" : "What they do"} hint="Work, studies or learning.">
        <input
          id="occupation"
          className="field"
          maxLength={120}
          autoCapitalize="sentences"
          placeholder="e.g. Teacher, studying law, in yeshiva"
          value={v.occupation ?? ""}
          onChange={(e) => set("occupation", e.target.value || null)}
        />
      </Field>
      <TopThree
        id="traits"
        legend={you ? "Three words that describe you" : "Three words that describe them"}
        value={v.traits}
        onChange={(t) => set("traits", t)}
      />
      <LanguagesPicker value={v.languages} onChange={(l) => set("languages", l)} legend={you ? "Languages you speak" : "Languages"} />
      <Field label={you ? "Your family's origins" : "Origins"} hint="e.g. Moroccan, Polish, Iraqi.">
        <input
          id="origins"
          className="field"
          maxLength={120}
          autoCapitalize="words"
          value={v.origins ?? ""}
          onChange={(e) => set("origins", e.target.value || null)}
        />
      </Field>
      <RelocatePicker
        value={v.can_relocate}
        onChange={(r) => set("can_relocate", r)}
        legend={you ? "Could you move country?" : "Could they move country?"}
      />
      <HairPicker value={v.hair} onChange={(h) => set("hair", h)} legend={you ? "Your hair colour" : "Hair colour"} />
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
        legend={you ? "The 3 traits that matter most to you" : "Top 3 traits they're looking for"}
        placeholders={["e.g. Kind", "e.g. Ambitious", "e.g. Good sense of humour"]}
        value={v.pref_traits}
        onChange={(t) => set("pref_traits", t)}
      />
      <ScaleSlider
        id="looks_importance"
        label={you ? "How important are looks to you?" : "How important looks are to them"}
        low="Not important"
        high="Very"
        value={v.looks_importance}
        onChange={(n) => set("looks_importance", n)}
      />
      <ChipPicker
        legend={you ? "Your type: hair colour" : "Their type: hair colour"}
        options={HAIR.filter((h) => h.key !== "other").map((h) => ({ value: h.key as string, label: h.label }))}
        value={v.pref_hair}
        onChange={(h) => set("pref_hair", h)}
      />
    </>
  );
}
