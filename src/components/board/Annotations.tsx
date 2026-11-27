"use client";

import type { Annotation } from "@/lib/board";

/** Callouts pinned to the right of a code line. */
export function Annotations({ items }: { items: Annotation[] }) {
  if (!items.length) return null;
  return (
    <span className="annotations">
      {items.map((a, i) => (
        <span key={i} className="callout">
          {a.token && <b>{a.token}</b>} ← {a.text}
        </span>
      ))}
    </span>
  );
}
