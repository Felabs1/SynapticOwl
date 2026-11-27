"use client";

import dynamic from "next/dynamic";
import { LessonBoard } from "@/components/board/LessonBoard";
import { DemoPlayer } from "@/components/DemoPlayer";

// Wallet + mic UI only make sense in the browser.
const VoiceWidget = dynamic(() => import("@/components/VoiceWidget").then((m) => m.VoiceWidget), { ssr: false });
const ProgressPanel = dynamic(() => import("@/components/ProgressPanel").then((m) => m.ProgressPanel), { ssr: false });

export default function Home() {
  return (
    <main>
      <header>
        <h1>🦉 SynapticOwl</h1>
        <ProgressPanel />
      </header>
      <div className="controls">
        <VoiceWidget />
        <DemoPlayer />
      </div>
      <LessonBoard />
    </main>
  );
}
