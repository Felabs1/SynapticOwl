"use client";

import { useState } from "react";
import { LessonBoard } from "@/components/board/LessonBoard";
import { useBoard, type BoardToolName } from "@/lib/board";
import { boardTools, type BoardToolKey } from "@/lib/boardTools";
import lesson from "../../../lessons/counter-program.json";

/**
 * /debug: fire board tools by hand, no voice agent needed.
 * Edit the JSON, click a tool, and see exactly what the agent would get back.
 */

const SAMPLES: Record<BoardToolKey, unknown> = {
  write_code: { file: "lib.rs", language: "rust", code: "use anchor_lang::prelude::*;\n\n#[account]\npub struct Counter {\n    pub count: u64,\n}\n" },
  highlight_lines: { file: "lib.rs", from: 3, to: 6 },
  annotate: { file: "lib.rs", line: 5, token: "u64", text: "8 bytes" },
  draw_diagram: {
    id: "counter",
    nodes: [
      { id: "user", label: "User", kind: "wallet" },
      { id: "program", label: "Counter Program", kind: "program" },
      { id: "acct", label: "Counter Account", kind: "account", data: "count: 0" },
    ],
    edges: [
      { from: "user", to: "program", label: "calls" },
      { from: "program", to: "acct", label: "writes" },
    ],
  },
  update_diagram: { id: "counter", changes: [{ op: "set_data", nodeId: "acct", data: "count: 1" }] },
  run_terminal: { command: "anchor build", output: "Compiling counter v0.1.0\n✅ Build successful" },
  show_scene: {
    id: "speed",
    type: "compare",
    title: "Blocks added",
    data: { left: { label: "Bitcoin", value: "~10 min", note: "next block: waiting", pace: 20 }, right: { label: "Solana", value: "~0.4 s", note: "+1 block / 0.4 s", pace: 0.4 } },
  },
  update_scene: { set: { right: { label: "Solana", value: "~0.2 s", note: "Alpenglow", pace: 0.2 } } },
  show_concept_card: { term: "Rent", definition: "SOL deposited to keep an account's data stored on-chain." },
  clear_board: {},
  get_board_state: {},
};

/** Calls an LLM might plausibly get wrong, to check the board fails gracefully. */
const BAD_CALLS: { label: string; tool: BoardToolKey; args: unknown }[] = [
  { label: "write_code without file", tool: "write_code", args: { code: "let x = 1;" } },
  { label: "highlight a missing file", tool: "highlight_lines", args: { file: "main.rs", from: 1, to: 2 } },
  { label: "annotate line 999", tool: "annotate", args: { file: "lib.rs", line: 999, text: "?" } },
  { label: "update an undrawn diagram", tool: "update_diagram", args: { id: "nope", changes: [{ op: "set_data", nodeId: "x", data: "1" }] } },
  { label: "edge to unknown node", tool: "draw_diagram", args: { id: "d", nodes: [{ id: "a", label: "A", kind: "wallet" }], edges: [{ from: "a", to: "b" }] } },
  { label: "numbers as strings (accepted)", tool: "highlight_lines", args: { file: "lib.rs", from: "1", to: "2" } },
  { label: "code in a ``` fence (accepted)", tool: "write_code", args: { file: "fenced.rs", code: "```rust\nfn main() {}\n```" } },
];

export default function DebugPage() {
  const { reset, timeline, cursor, seek } = useBoard();
  const [tool, setTool] = useState<BoardToolKey>("write_code");
  const [json, setJson] = useState(JSON.stringify(SAMPLES.write_code, null, 2));
  const [log, setLog] = useState<{ tool: string; result: string }[]>([]);

  const call = async (name: BoardToolKey, args: unknown) => {
    const result = await boardTools[name](args as never);
    setLog((l) => [{ tool: name, result }, ...l].slice(0, 30));
  };

  const send = () => {
    let args: unknown;
    try {
      args = JSON.parse(json || "{}");
    } catch (e) {
      return setLog((l) => [{ tool, result: `invalid JSON: ${(e as Error).message}` }, ...l]);
    }
    call(tool, args);
  };

  /** Apply every step of the scripted lesson at once (no narration). */
  const loadLesson = async () => {
    reset();
    for (const s of lesson.steps as { tool: BoardToolName | null; args: unknown }[]) {
      if (s.tool) await call(s.tool, s.args);
    }
  };

  return (
    <main className="debug-page">
      <header>
        <h1>Board debugger</h1>
        <a href="/">← back to the app</a>
      </header>

      <div className="debug">
        <section className="panel">
          <div className="debug-tools">
            {(Object.keys(SAMPLES) as BoardToolKey[]).map((t) => (
              <button
                key={t}
                className={t === tool ? "active" : ""}
                onClick={() => {
                  setTool(t);
                  setJson(JSON.stringify(SAMPLES[t], null, 2));
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <textarea value={json} onChange={(e) => setJson(e.target.value)} spellCheck={false} rows={12} aria-label="Tool arguments (JSON)" />
          <div className="debug-tools">
            <button className="primary" onClick={send}>Send {tool}</button>
            <button onClick={loadLesson}>Load counter lesson</button>
            <button onClick={reset}>Reset board</button>
          </div>

          <h3>Broken calls</h3>
          <div className="debug-tools">
            {BAD_CALLS.map((b) => (
              <button key={b.label} onClick={() => call(b.tool, b.args)}>{b.label}</button>
            ))}
          </div>
        </section>

        <section className="panel debug-log" aria-live="polite">
          <h3>What the agent gets back</h3>
          {log.length === 0 && <p className="credential-hint">Nothing called yet.</p>}
          {log.map((e, i) => (
            <div key={i} className={e.result === "ok" ? "" : "err"}>
              <b>{e.tool}</b>
              <pre>{e.result}</pre>
            </div>
          ))}
        </section>
      </div>

      <div className="debug-steps">
        <span>Timeline</span>
        <input
          type="range"
          min={0}
          max={timeline.length}
          value={cursor}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Board timeline"
        />
        <span>
          {cursor}/{timeline.length}
        </span>
      </div>
      <div className="debug-board">
        <LessonBoard />
      </div>
    </main>
  );
}
