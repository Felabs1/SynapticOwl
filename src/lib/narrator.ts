"use client";

import { create } from "zustand";

/**
 * Speaks text out loud in the tutor's voice.
 *
 * Tries /api/tts (ElevenLabs, same voice as the agent) and falls back to the
 * browser's built-in speech if voice isn't configured or the request fails.
 * Only one thing speaks at a time: a new speak() cancels the previous one.
 */

interface NarratorStore {
  speaking: boolean;
  paused: boolean;
  enabled: boolean;
  setEnabled: (on: boolean) => void;
}

export const useNarrator = create<NarratorStore>((set) => ({
  speaking: false,
  paused: false,
  enabled: true,
  setEnabled: (enabled) => {
    if (!enabled) narrator.stop();
    set({ enabled });
  },
}));

const cache = new Map<string, Promise<string | null>>();
let ttsAvailable = true;
let current: { audio?: HTMLAudioElement; finish: () => void } | null = null;
let token = 0;

function fetchAudio(text: string): Promise<string | null> {
  if (!ttsAvailable) return Promise.resolve(null);
  let p = cache.get(text);
  if (!p) {
    p = fetch("/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    })
      .then(async (r) => {
        if (r.status === 503) ttsAvailable = false; // not configured: stop trying
        if (!r.ok) return null;
        return URL.createObjectURL(await r.blob());
      })
      .catch(() => null);
    cache.set(text, p);
    p.then((url) => url === null && cache.delete(text));
  }
  return p;
}

function browserSpeak(text: string, isCurrent: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === "undefined" || !isCurrent()) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => resolve();
    u.onerror = () => resolve();
    current = { finish: resolve };
    speechSynthesis.speak(u);
  });
}

export const narrator = {
  /** Speak `text`; resolves when it finishes or is interrupted. */
  async speak(text: string): Promise<void> {
    narrator.stop();
    const clean = text.trim();
    if (!clean || !useNarrator.getState().enabled) return;
    const my = ++token;
    const isCurrent = () => my === token;
    useNarrator.setState({ speaking: true });

    const url = await fetchAudio(clean);
    if (!isCurrent()) return;
    if (url) {
      await new Promise<void>((resolve) => {
        const audio = new Audio(url);
        const finish = () => resolve();
        audio.onended = finish;
        audio.onerror = finish;
        current = { audio, finish };
        // Held (e.g. lesson paused): wait for resume() to start playback.
        if (useNarrator.getState().paused) return;
        // Autoplay can be blocked until the user interacts; fall back to browser speech.
        audio.play().catch(() => browserSpeak(clean, isCurrent).then(finish));
      });
    } else {
      await browserSpeak(clean, isCurrent);
    }
    if (isCurrent()) {
      current = null;
      useNarrator.setState({ speaking: false });
    }
  },

  /** Warm the cache so the next line starts without a gap. */
  preload(text: string) {
    if (text.trim() && useNarrator.getState().enabled) void fetchAudio(text.trim());
  },

  pause() {
    current?.audio?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.pause();
    useNarrator.setState({ paused: true });
  },

  resume() {
    current?.audio?.play().catch(() => {});
    if (typeof speechSynthesis !== "undefined") speechSynthesis.resume();
    useNarrator.setState({ paused: false });
  },

  stop() {
    token++;
    if (current?.audio) {
      current.audio.pause();
      current.audio.src = "";
    }
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    current?.finish();
    current = null;
    // `paused` is left as is: it's owned by the UI (pause()/resume()).
    useNarrator.setState({ speaking: false });
  },
};
