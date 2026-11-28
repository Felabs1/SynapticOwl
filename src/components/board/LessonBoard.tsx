"use client";

import { CodeEditor } from "./CodeEditor";
import { Diagram } from "./Diagram";
import { Terminal } from "./Terminal";

/** The live lesson board: editor + diagram on top, terminal below (design layout). */
export function LessonBoard() {
  return (
    <>
      <div className="board-top">
        <CodeEditor />
        <Diagram />
      </div>
      <Terminal />
    </>
  );
}
