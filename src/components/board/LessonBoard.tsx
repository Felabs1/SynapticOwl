"use client";

import { useBoard } from "@/lib/board";
import { Captions } from "./Captions";
import { CodeEditor } from "./CodeEditor";
import { Diagram } from "./Diagram";
import { Scene } from "./Scene";
import { Terminal } from "./Terminal";

/**
 * The live lesson board.
 * - No code (concept questions): the visual the tutor used last (an animated scene or the
 *   diagram) fills the board, drawn large, with word-by-word captions over it.
 * - Code on the board: editor + that visual side by side, terminal below.
 */
export function LessonBoard() {
  const hasCode = useBoard((s) => Object.keys(s.snapshot.files).length > 0);
  const hasTerminal = useBoard((s) => s.snapshot.terminal.length > 0);
  const focus = useBoard((s) => s.snapshot.focus);
  const visual = focus === "scene" ? <Scene /> : <Diagram focus={!hasCode} />;

  if (!hasCode) {
    return (
      <>
        <div className="board-top concept-board">
          {visual}
          <Captions />
        </div>
        {hasTerminal && <Terminal />}
      </>
    );
  }
  return (
    <>
      <div className="board-top">
        <CodeEditor />
        {visual}
        <Captions />
      </div>
      <Terminal />
    </>
  );
}
