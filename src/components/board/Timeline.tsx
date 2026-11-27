"use client";

import { useBoard } from "@/lib/board";

/** Rewind / replay controls over the lesson timeline, plus copy-code. */
export function Timeline() {
  const { timeline, cursor, seek, stepBack, stepForward, snapshot, typingSpeed, setTypingSpeed } = useBoard();
  const file = snapshot.activeFile ? snapshot.files[snapshot.activeFile] : null;

  return (
    <div className="timeline">
      <button onClick={stepBack} disabled={cursor === 0} aria-label="Step back">⏪</button>
      <input
        type="range"
        min={0}
        max={timeline.length}
        value={cursor}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Lesson timeline"
      />
      <button onClick={stepForward} disabled={cursor === timeline.length} aria-label="Step forward">⏩</button>
      <span className="muted">{cursor}/{timeline.length}</span>
      <label className="muted">
        speed
        <select value={typingSpeed} onChange={(e) => setTypingSpeed(Number(e.target.value))}>
          <option value={35}>slow</option>
          <option value={18}>normal</option>
          <option value={6}>fast</option>
        </select>
      </label>
      <button disabled={!file} onClick={() => file && navigator.clipboard.writeText(file.lines.join("\n"))}>
        📋 Copy code
      </button>
    </div>
  );
}
