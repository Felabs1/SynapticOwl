"use client";

import { applyStep, board, useBoard, type BoardSnapshot, type BoardToolName } from "./board";
import { normalize, speech } from "./speech";
import { validateToolCall } from "./toolValidation";

/**
 * Client tools the ElevenLabs agent calls. Names and parameters must match
 * config/board-tools.json, prompts/persona.md and the tools registered on the agent.
 *
 * Every tool returns immediately with "ok" or an "error: ..." string the agent can act on.
 *
 * Cues: any visual tool can carry `cue: "<words>"`. The step is then held back and lands
 * on the board when the tutor actually SAYS those words (speech.ts), so visuals appear in
 * sync with the voice instead of all at once. Held steps apply in order; if a cue is never
 * heard they still land after CUE_TIMEOUT_MS, so nothing gets stuck.
 */

const CUE_TIMEOUT_MS = 9000;

interface Held {
  tool: BoardToolName;
  args: unknown;
  cue?: string;
  /** Words spoken since this step was queued (a cue only matches what's said after it). */
  heard: string;
  deadline: number;
}

let held: Held[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

/** What the board will look like once every held step has landed (used for validation). */
function projected(): BoardSnapshot {
  return held.reduce((s, h) => applyStep(s, { tool: h.tool, args: h.args, at: 0 }), board.snapshot());
}

/** Land held steps from the front of the queue whose cue was heard (or timed out). */
function flush(all = false) {
  const now = Date.now();
  while (held.length) {
    const h = held[0];
    const due = all || !h.cue || h.deadline <= now || h.heard.includes(normalize(h.cue));
    if (!due) break;
    held.shift();
    board.push(h.tool, h.args);
  }
  schedule();
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = held.length ? setTimeout(() => flush(), Math.max(50, held[0].deadline - Date.now())) : null;
}

speech.onWord((word) => {
  if (!held.length) return;
  for (const h of held) h.heard = `${h.heard} ${word}`.slice(-400);
  flush();
});

// A rewind / reset clears anything still waiting.
useBoard.subscribe((s, prev) => {
  if (s.timeline.length < prev.timeline.length && held.length) {
    held = [];
    schedule();
  }
});

/** Validate, then put the step on the board now or hold it for its spoken cue. */
const step = (tool: BoardToolName) => async (args: unknown) => {
  const v = validateToolCall(tool, args, projected());
  if (!v.ok) {
    console.warn("[board] rejected tool call", v.error, args);
    return `error: ${v.error}`;
  }
  if (tool === "clear_board") {
    held = [];
    speech.reset();
  }
  // Steps after a held one wait their turn, so the board keeps the order the tutor intended.
  if (v.cue || held.length) {
    held.push({ tool, args: v.args, cue: v.cue, heard: "", deadline: Date.now() + CUE_TIMEOUT_MS });
    schedule();
    return "ok";
  }
  board.push(tool, v.args);
  return "ok";
};

export const boardTools = {
  write_code: step("write_code"),
  highlight_lines: step("highlight_lines"),
  annotate: step("annotate"),
  draw_diagram: step("draw_diagram"),
  update_diagram: step("update_diagram"),
  show_scene: step("show_scene"),
  update_scene: step("update_scene"),
  run_terminal: step("run_terminal"),
  show_concept_card: step("show_concept_card"),
  clear_board: step("clear_board"),

  /** Lets the agent see what's on the board (with line numbers) before quizzing or editing. */
  get_board_state: async () => {
    const s = projected();
    const files = Object.values(s.files).map(
      (f) => `--- ${f.name} ---\n` + f.lines.map((l, i) => `${i + 1}: ${l}`).join("\n"),
    );
    const diagrams = Object.values(s.diagrams).map(
      (d) =>
        `diagram ${d.id}: ` +
        d.nodes.map((n) => `${n.id} "${n.label}" [${n.kind}]${n.data ? ` (${n.data})` : ""}`).join(", "),
    );
    const scene = s.scene ? [`scene ${s.scene.id} (${s.scene.type}), revealed ${s.scene.reveal}: ${JSON.stringify(s.scene.data)}`] : [];
    return [...files, ...diagrams, ...scene].join("\n\n") || "The board is empty.";
  },
};

/** Land everything still waiting (e.g. the tutor stopped talking). */
export function flushHeldSteps() {
  flush(true);
}

export type BoardToolKey = keyof typeof boardTools;
