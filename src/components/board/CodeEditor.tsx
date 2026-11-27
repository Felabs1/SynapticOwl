"use client";

import { useEffect, useState } from "react";
import { useBoard } from "@/lib/board";
import { Annotations } from "./Annotations";

/**
 * Shows the active file. Newly written lines are "typed" character by character
 * at board.typingSpeed so the code appears in step with the narration.
 * TODO: swap the <pre> for Monaco/CodeMirror for real syntax highlighting.
 */
export function CodeEditor() {
  const { files, activeFile, highlight, lastWrite, annotations } = useBoard((s) => s.snapshot);
  const typingSpeed = useBoard((s) => s.typingSpeed);
  const file = activeFile ? files[activeFile] : null;

  // Number of characters of the newest write revealed so far.
  const [revealed, setRevealed] = useState(Infinity);
  const newText =
    file && lastWrite?.file === file.name ? file.lines.slice(lastWrite.from - 1, lastWrite.to).join("\n") : "";

  useEffect(() => {
    if (!newText) return setRevealed(Infinity);
    setRevealed(0);
    const id = setInterval(() => {
      setRevealed((r) => {
        if (r >= newText.length) {
          clearInterval(id);
          return Infinity;
        }
        return r + 1;
      });
    }, typingSpeed);
    return () => clearInterval(id);
  }, [newText, typingSpeed]);

  if (!file) return <div className="panel empty">The code will appear here.</div>;

  let budget = revealed;
  return (
    <div className="panel editor">
      <div className="tab">{file.name}</div>
      <pre>
        {file.lines.map((line, i) => {
          const n = i + 1;
          const isNew = lastWrite && lastWrite.file === file.name && n >= lastWrite.from && n <= lastWrite.to;
          let text = line;
          if (isNew) {
            text = line.slice(0, Math.max(0, budget));
            budget -= line.length + 1;
          }
          const lit = highlight && highlight.file === file.name && n >= highlight.from && n <= highlight.to;
          return (
            <div key={i} className={`line${lit ? " lit" : ""}`}>
              <span className="ln">{n}</span>
              <code>{text || " "}</code>
              <Annotations items={annotations.filter((a) => a.file === file.name && a.line === n)} />
            </div>
          );
        })}
      </pre>
    </div>
  );
}
