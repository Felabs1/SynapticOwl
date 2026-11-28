"use client";

import { useState } from "react";
import { useBoard } from "@/lib/board";
import { boardTools } from "@/lib/boardTools";
import type { BoardToolName } from "@/lib/board";
import { animationMs } from "@/lib/toolValidation";
import lesson from "../../lessons/counter-program.json";

type Step = { say: string; tool: BoardToolName | null; args: any };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Plays the scripted counter lesson without the voice agent, using browser
 * speech synthesis for narration. Handy for the demo video and offline testing.
 */
export function DemoPlayer() {
  const reset = useBoard((s) => s.reset);
  const typingSpeed = useBoard((s) => s.typingSpeed);
  const [playing, setPlaying] = useState(false);

  const play = async () => {
    setPlaying(true);
    reset();
    for (const step of lesson.steps as Step[]) {
      if (step.tool) {
        const result = await boardTools[step.tool](step.args);
        if (result !== "ok") console.error("[demo] lesson step failed:", result);
      }
      // Narrate while the step animates; move on when both are done.
      await Promise.all([speak(step.say), sleep(step.tool ? animationMs(step.tool, step.args, typingSpeed) : 0)]);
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
