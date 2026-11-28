"use client";

import { create } from "zustand";
import { useBoard, type BoardToolName } from "./board";
import { boardTools } from "./boardTools";
import { animationMs } from "./toolValidation";
import { narrator } from "./narrator";
import { useTranscript } from "./transcript";
import lesson from "../../lessons/counter-program.json";

/**
 * Plays the scripted counter lesson (lessons/counter-program.json) without the voice
 * agent: board steps plus narration in the tutor's voice (src/lib/narrator.ts). Used when no agent is
 * configured, and for a reliable demo-video take.
 */

type Step = { say: string; tool: BoardToolName | null; args: unknown };
const STEPS = lesson.steps as Step[];

interface DemoStore {
  playing: boolean;
  paused: boolean;
  index: number;
  total: number;
  play: () => void;
  togglePause: () => void;
  stop: () => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let runId = 0;

export const useDemo = create<DemoStore>((set, get) => ({
  playing: false,
  paused: false,
  index: 0,
  total: STEPS.length,

  play: () => {
    const id = ++runId;
    useBoard.getState().reset();
    useTranscript.getState().clear();
    useTranscript.getState().add("user", "Teach me how to write a simple smart contract on Solana.");
    set({ playing: true, paused: false, index: 0 });
    run(id);
  },
  togglePause: () => {
    if (!get().playing) return get().play();
    const paused = !get().paused;
    if (paused) narrator.pause();
    else narrator.resume();
    set({ paused });
  },
  stop: () => {
    runId++;
    narrator.stop();
    set({ playing: false, paused: false });
  },
}));

async function run(id: number) {
  const alive = () => id === runId;
  for (let i = 0; i < STEPS.length && alive(); i++) {
    while (useDemo.getState().paused && alive()) await sleep(150);
    if (!alive()) return;
    useDemo.setState({ index: i });
    const step = STEPS[i];
    if (step.tool) {
      const result = await boardTools[step.tool](step.args);
      if (result !== "ok") console.error("[demo] lesson step failed:", result);
    }
    useTranscript.getState().add("tutor", step.say);
    if (STEPS[i + 1]) narrator.preload(STEPS[i + 1].say);
    const typing = step.tool ? animationMs(step.tool, step.args, useBoard.getState().typingSpeed) : 0;
    await Promise.all([narrator.speak(step.say), sleep(typing)]);
  }
  if (alive()) useDemo.setState({ playing: false, paused: false });
}
