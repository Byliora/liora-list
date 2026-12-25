"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import { fullName, type Idea } from "@/lib/people";

type Row = Pick<Idea, "id" | "person_a" | "person_b" | "rejected_by" | "reject_reasons" | "reject_note" | "created_at">;
type Name = { id: string; first_name: string; surname: string };

/** Ideas for this person that didn't go ahead, and why, so their real preferences show. */
export function RejectionHistory({ personId, firstName }: { personId: string; firstName: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [names, setNames] = useState<Record<string, Name>>({});

  useEffect(() => {
    (async () => {
      const { data } = await db()
        .from("ideas")
        .select("id,person_a,person_b,rejected_by,reject_reasons,reject_note,created_at")
        .or(`person_a.eq.${personId},person_b.eq.${personId}`)
        .not("rejected_by", "is", null)
        .order("created_at", { ascending: false });
      const list = (data as Row[]) ?? [];
      setRows(list);
      const others = [...new Set(list.map((r) => (r.person_a === personId ? r.person_b : r.person_a)).filter((x): x is string => !!x))];
      if (others.length) {
        const { data: ppl } = await db().from("people").select("id,first_name,surname").in("id", others);
        setNames(Object.fromEntries(((ppl as Name[]) ?? []).map((p) => [p.id, p])));
      }
    })();
  }, [personId]);

  if (!rows.length) return null;
  const saidNo = (r: Row) => {
    const mine = r.person_a === personId ? "a" : "b";
    return r.rejected_by === "both" ? "both" : r.rejected_by === mine ? "me" : "them";
  };
  const theirs = rows.filter((r) => saidNo(r) !== "them");
  const reasons = theirs.flatMap((r) => r.reject_reasons ?? []);
  const counts = [...new Set(reasons)].map((x) => [x, reasons.filter((y) => y === x).length] as const).sort((a, b) => b[1] - a[1]);

  return (
    <section className="card flex flex-col gap-3 p-4" aria-label="Ideas that didn't go ahead">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold">Didn&apos;t go ahead</h2>
        {counts.length > 0 && (
          <p className="text-sm text-cream-muted">
            When {firstName} said no: {counts.map(([x, n]) => (n > 1 ? `${x} (${n})` : x)).join(", ")}
          </p>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => {
          const otherId = r.person_a === personId ? r.person_b : r.person_a;
          const other = otherId ? names[otherId] : undefined;
          const who = saidNo(r);
          return (
            <li key={r.id} className="flex flex-col gap-0.5 border-t border-wine-line pt-2 text-sm first:border-0 first:pt-0">
              <span>
                {other ? (
                  <Link href={`/person?id=${other.id}`} className="font-bold underline underline-offset-4">
                    {fullName(other)}
                  </Link>
                ) : (
                  <span className="font-bold">{otherId ? "Deleted profile" : "An idea"}</span>
                )}
                <span className="text-cream-muted">
                  {" · "}
                  {who === "both" ? "Both said no" : who === "me" ? `${firstName} said no` : `${other?.first_name ?? "They"} said no`}
                </span>
              </span>
              {r.reject_reasons?.length ? <span>{r.reject_reasons.join(" · ")}</span> : null}
              {r.reject_note && <span className="whitespace-pre-wrap text-cream-muted">“{r.reject_note}”</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
