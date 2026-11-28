"use client";

import { create } from "zustand";

/** What was said in the session: live ElevenLabs messages or scripted demo narration. */
export interface TranscriptEntry {
  id: number;
  role: "user" | "tutor";
  text: string;
}

interface TranscriptStore {
  entries: TranscriptEntry[];
  add: (role: TranscriptEntry["role"], text: string) => void;
  clear: () => void;
}

let nextId = 1;

export const useTranscript = create<TranscriptStore>((set) => ({
  entries: [],
  add: (role, text) => {
    const clean = text.trim();
    if (!clean) return;
    set((s) => ({ entries: [...s.entries, { id: nextId++, role, text: clean }].slice(-80) }));
  },
  clear: () => set({ entries: [] }),
}));
