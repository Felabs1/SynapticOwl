"use client";

import { useBoard } from "@/lib/board";

export function Terminal() {
  const entries = useBoard((s) => s.snapshot.terminal);
  if (!entries.length) return null;
  return (
    <div className="panel terminal">
      {entries.map((e, i) => (
        <div key={i}>
          <div className="cmd">$ {e.command}</div>
          <pre className="out">{e.output}</pre>
        </div>
      ))}
    </div>
  );
}
