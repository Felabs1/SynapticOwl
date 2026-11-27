"use client";

import { board, type BoardToolName } from "./board";

/**
 * Client tools the ElevenLabs agent calls. Names and parameters must match
 * config/board-tools.json and the tools registered on the agent.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wrap a board step so each tool logs to the timeline and returns "ok". */
const step =
  (tool: BoardToolName, waitFor?: (args: any) => number) =>
  async (args: any) => {
    board.push(tool, args);
    if (waitFor) await sleep(waitFor(args));
    return "ok";
  };

export const boardTools = {
  // Wait roughly as long as the typing animation so the next tool call lands after it.
  write_code: step("write_code", (a) => String(a.code ?? "").length * board.typingSpeed()),
  highlight_lines: step("highlight_lines"),
  annotate: step("annotate"),
  draw_diagram: step("draw_diagram", () => 600),
  update_diagram: step("update_diagram", () => 400),
  run_terminal: step("run_terminal", (a) => 300 + String(a.output ?? "").length * 4),
  show_concept_card: step("show_concept_card"),
  clear_board: step("clear_board"),

  /** Lets the agent see what's on the board (with line numbers) before quizzing or editing. */
  get_board_state: async () => {
    const s = board.snapshot();
    const files = Object.values(s.files).map(
      (f) => `--- ${f.name} ---\n` + f.lines.map((l, i) => `${i + 1}: ${l}`).join("\n")
    );
    const diagrams = Object.values(s.diagrams).map(
      (d) => `diagram ${d.id}: ` + d.nodes.map((n) => `${n.label}${n.data ? ` (${n.data})` : ""}`).join(", ")
    );
    return [...files, ...diagrams].join("\n\n") || "The board is empty.";
  },
};

export type BoardTools = typeof boardTools;
