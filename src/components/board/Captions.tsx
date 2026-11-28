"use client";

import { useSpeech } from "@/lib/speech";

/**
 * Word-by-word captions on the board, synced to the voice (speech.ts).
 * Numbers and key terms are highlighted, like on-screen captions in an explainer video.
 */
const KEY = /^(\d[\d.,]*%?|~?\d[\d.,]*\w*|solana|sol|validators?|leader|accounts?|programs?|pdas?|rent|fees?|transactions?|blocks?|lamports|anchor|signer|stake|seconds?|minutes?)[.,!?]?$/i;

export function Captions() {
  const words = useSpeech((s) => s.words);
  if (!words.length) return null;
  return (
    <div className="board-captions" aria-live="polite">
      <p>
        {words.map((w, i) => (
          <span key={i} className={`${KEY.test(w) ? "caption-key" : ""} ${i === words.length - 1 ? "caption-new" : ""}`}>
            {w}{" "}
          </span>
        ))}
      </p>
    </div>
  );
}
