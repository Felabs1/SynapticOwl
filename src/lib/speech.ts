"use client";

import { create } from "zustand";

/**
 * The speech clock: which words the tutor has actually said, as it says them.
 *
 * Fed from three sources, all reduced to "this word was just spoken":
 *   - live voice: ElevenLabs alignment events (exact per-character timings)
 *   - narrated audio (type mode, lessons): words spread over the clip's real duration
 *   - browser speech fallback: the speech engine's word-boundary events
 *
 * Used for karaoke captions and for cue-timed board steps (see boardTools.ts).
 */

interface SpeechStore {
  /** Words of the line being spoken right now, revealed so far. */
  words: string[];
  /** Everything spoken since the last reset, lowercased, for cue matching. */
  heard: string;
  /** Bumped every time a word is spoken. */
  tick: number;
}

export const useSpeech = create<SpeechStore>(() => ({ words: [], heard: "", tick: 0 }));

const listeners = new Set<(word: string) => void>();
let timers: ReturnType<typeof setTimeout>[] = [];

/**
 * The voice model can emit expressive audio tags ("[happy]", "[slow]", "[laughs softly]").
 * They shape the voice but must never be shown or read out as words.
 */
export const stripAudioTags = (s: string) => s.replace(/\[[^\]\n]{1,40}\]\s*/g, "").replace(/\s{2,}/g, " ").trim();

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

function emitWord(word: string) {
  const w = word.trim();
  if (!w) return;
  useSpeech.setState((s) => {
    // A new sentence starts a fresh caption line.
    const words = /[.!?]$/.test(s.words[s.words.length - 1] ?? "") || s.words.length > 18 ? [w] : [...s.words, w];
    const heard = `${s.heard} ${normalize(w)}`.slice(-600);
    return { words, heard, tick: s.tick + 1 };
  });
  const nw = normalize(w);
  listeners.forEach((fn) => fn(nw));
}

export const speech = {
  /** Subscribe to every spoken word (normalized). */
  onWord(fn: (word: string) => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  /** Live voice: an ElevenLabs alignment chunk that is starting to play now. */
  alignment(chars: string[], startMs: number[]) {
    let word = "";
    let wordStart = 0;
    let inTag = false; // inside an audio tag like "[happy]": skip it
    chars.forEach((c, i) => {
      if (c === "[") inTag = true;
      if (inTag) {
        if (c === "]") inTag = false;
        return;
      }
      if (/\s/.test(c)) {
        if (word) {
          const text = word;
          timers.push(setTimeout(() => emitWord(text), wordStart));
        }
        word = "";
      } else {
        if (!word) wordStart = startMs[i] ?? 0;
        word += c;
      }
    });
    if (word) {
      const text = word;
      timers.push(setTimeout(() => emitWord(text), wordStart));
    }
  },

  /** Narrated audio of known length: reveal words in proportion to their length. */
  timed(text: string, durationMs: number) {
    const words = stripAudioTags(text).split(/\s+/).filter(Boolean);
    const total = words.reduce((n, w) => n + w.length + 1, 0) || 1;
    let at = 0;
    for (const w of words) {
      const t = (at / total) * durationMs;
      timers.push(setTimeout(() => emitWord(w), t));
      at += w.length + 1;
    }
  },

  /** Browser speech: one word-boundary event. */
  word(w: string) {
    emitWord(w);
  },

  /** Cancel pending words (speech was interrupted or stopped). */
  cancel() {
    timers.forEach(clearTimeout);
    timers = [];
  },

  /** New conversation / board: forget what was said. */
  reset() {
    speech.cancel();
    useSpeech.setState({ words: [], heard: "", tick: 0 });
  },
};
