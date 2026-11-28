"use client";

import { board, type BoardToolName } from "./board";
import { validateToolCall } from "./toolValidation";

/**
 * Client tools the ElevenLabs agent calls. Names and parameters must match
 * config/board-tools.json, prompts/persona.md and the tools registered on the agent.
 *
 * Every tool returns immediately (animations run on their own) with either "ok"
 * or an "error: ..." string. The agent is set up to wait for tool responses
 * (expects_response: true), so it reads these errors and retries with fixed arguments.
 */

/** Validate, then push a step to the board timeline. */
const step = (tool: BoardToolName) => async (args: unknown) => {
  const v = validateToolCall(tool, args, board.snapshot());
  if (!v.ok) {
    console.warn("[board] rejected tool call", v.error, args);
    return `error: ${v.error}`;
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
  run_terminal: step("run_terminal"),
  show_concept_card: step("show_concept_card"),
  clear_board: step("clear_board"),

  /** Lets the agent see what's on the board (with line numbers) before quizzing or editing. */
  get_board_state: async () => {
    const s = board.snapshot();
    const files = Object.values(s.files).map(
      (f) => `--- ${f.name} ---\n` + f.lines.map((l, i) => `${i + 1}: ${l}`).join("\n")
    );
    const diagrams = Object.values(s.diagrams).map(
      (d) =>
        `diagram ${d.id}: ` +
        d.nodes.map((n) => `${n.id} "${n.label}" [${n.kind}]${n.data ? ` (${n.data})` : ""}`).join(", ")
    );
    return [...files, ...diagrams].join("\n\n") || "The board is empty.";
  },
};

export type BoardToolKey = keyof typeof boardTools;
