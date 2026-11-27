"use client";

import { useState } from "react";
import { useBoard } from "@/lib/board";
import { boardTools } from "@/lib/boardTools";
import lesson from "../../lessons/counter-program.json";

type Step = { say: string; tool: keyof typeof boardTools | null; args: any };

/**
 * Plays the scripted counter lesson without the voice agent, using browser
 * speech synthesis for narration. Handy for the demo video and offline testing.
 */
export function DemoPlayer() {
  const reset = useBoard((s) => s.reset);
  const [playing, setPlaying] = useState(false);

  const play = async () => {
    setPlaying(true);
    reset();
    for (const step of lesson.steps as Step[]) {
      if (step.tool) await (boardTools[step.tool] as (a: any) => Promise<string>)(step.args);
      await speak(step.say);
    }
    setPlaying(false);
  };

  return (
    <button onClick={play} disabled={playing}>
      {playing ? "Playing…" : `▶ Demo lesson: ${lesson.title}`}
    </button>
  );
}

function speak(text: string) {
  return new Promise<void>((resolve) => {
    if (typeof speechSynthesis === "undefined") return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}
