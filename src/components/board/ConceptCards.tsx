"use client";

import { useBoard } from "@/lib/board";

export function ConceptCards() {
  const cards = useBoard((s) => s.snapshot.cards);
  if (!cards.length) return null;
  return (
    <aside className="cards">
      {cards.map((c) => (
        <div key={c.term} className="card">
          <b>{c.term}</b>
          <p>{c.definition}</p>
        </div>
      ))}
    </aside>
  );
}
