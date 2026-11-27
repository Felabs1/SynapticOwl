"use client";

import { CodeEditor } from "./CodeEditor";
import { ConceptCards } from "./ConceptCards";
import { Diagram } from "./Diagram";
import { Terminal } from "./Terminal";
import { Timeline } from "./Timeline";

/** Layout: diagram on top, editor + concept cards in the middle, terminal below. */
export function LessonBoard() {
  return (
    <section className="board">
      <Diagram />
      <div className="board-main">
        <CodeEditor />
        <ConceptCards />
      </div>
      <Terminal />
      <Timeline />
    </section>
  );
}
