"use client";

import { create } from "zustand";
import { speech } from "./speech";

/**
 * Speaks text out loud in the tutor's voice.
 *
 * Tries /api/tts (ElevenLabs, same voice as the agent) and falls back to the
 * browser's built-in speech if voice isn't configured or the request fails.
 * Only one thing speaks at a time:
 *   speak(text) interrupts whatever is playing (lesson steps, the demo);
 *   say(text)   queues behind it (agent replies in type mode, which arrive in pieces
 *               faster than they can be read; interrupting would skip words).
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
/** The current persona's ElevenLabs voice (set by the app). */
let voiceId: string | undefined;
let voiceHq = false;
let ttsAvailable = true;
let current: { audio?: HTMLAudioElement; finish: () => void } | null = null;
let token = 0;
let queue: string[] = [];
let queueGen = 0;
let draining = false;

function fetchAudio(text: string): Promise<string | null> {
  if (!ttsAvailable) return Promise.resolve(null);
  const cacheKey = `${voiceId ?? ""}|${voiceHq ? "hq" : ""}|${text}`;
  let p = cache.get(cacheKey);
  if (!p) {
    p = fetch("/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, voiceId, hq: voiceHq }),
    })
      .then(async (r) => {
        if (r.status === 503) ttsAvailable = false; // not configured: stop trying
        if (!r.ok) return null;
        return URL.createObjectURL(await r.blob());
      })
      .catch(() => null);
    cache.set(cacheKey, p);
    p.then((url) => url === null && cache.delete(cacheKey));
  }
  return p;
}

function browserSpeak(text: string, isCurrent: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === "undefined" || !isCurrent()) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    // Feed captions / cues word by word.
    u.onboundary = (e) => {
      if (e.name !== "word") return;
      const len = e.charLength || (text.slice(e.charIndex).search(/\s/) + 1 || text.length - e.charIndex);
      speech.word(text.slice(e.charIndex, e.charIndex + len));
    };
    u.onend = () => resolve();
    u.onerror = () => resolve();
    current = { finish: resolve };
    speechSynthesis.speak(u);
  });
}

/** Play one line; resolves when it finishes or is interrupted by stop(). */
async function play(text: string): Promise<void> {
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
        // Captions / cues: spread the words over the clip's real length once it starts.
        audio.addEventListener(
          "playing",
          () => speech.timed(clean, (Number.isFinite(audio.duration) ? audio.duration : clean.length / 14) * 1000),
          { once: true },
        );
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
}

async function drain() {
  if (draining) return;
  draining = true;
  const gen = queueGen;
  while (queue.length && gen === queueGen) {
    await play(queue.shift()!);
  }
  draining = false;
  // stop() during playback bumps queueGen; pick up anything queued after it.
  if (queue.length) void drain();
}

export const narrator = {
  /** Use this ElevenLabs voice for narration (the selected persona's voice). */
  setVoice(id: string | undefined, hq = false) {
    voiceId = id;
    voiceHq = hq;
  },

  /** Interrupt whatever is playing and speak `text`; resolves when it finishes or is interrupted. */
  async speak(text: string): Promise<void> {
    narrator.stop();
    return play(text);
  },

  /** Queue `text` to be spoken after whatever is playing (no words get cut off). */
  say(text: string) {
    const clean = text.trim();
    if (!clean || !useNarrator.getState().enabled) return;
    void fetchAudio(clean); // start fetching now so it's ready when its turn comes
    queue.push(clean);
    void drain();
  },

  /** Warm the cache so the next line starts without a gap. */
  preload(text: string) {
    if (text.trim() && useNarrator.getState().enabled) void fetchAudio(text.trim());
  },

  pause() {
    speech.cancel();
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
    speech.cancel();
    queue = [];
    queueGen++;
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
