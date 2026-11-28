import type { BoardSnapshot, BoardToolName, DiagramEdge, DiagramNode, NodeKind } from "./board";

/**
 * Validates and normalizes the arguments the LLM sends to a board tool.
 *
 * LLMs regularly send numbers as strings, wrap code in ``` fences, point at lines
 * that don't exist, or update a diagram they never drew. Instead of crashing the
 * board, we fix what is safe to fix and return a short error the agent can read
 * and correct on its next call.
 */

export type Validation = { ok: true; args: any } | { ok: false; error: string };

const NODE_KINDS: NodeKind[] = ["wallet", "program", "account", "pda", "tx"];
const DIAGRAM_OPS = ["set_data", "add_node", "add_edge", "pulse_edge", "remove_node"];

const fail = (tool: string, msg: string): Validation => ({ ok: false, error: `${tool}: ${msg}` });

const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Accepts 3, "3" or 3.0; returns an integer or null. */
function toInt(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null;
}

/** Remove a surrounding ```lang ... ``` fence if the model added one. */
function stripFence(code: string): string {
  const m = code.match(/^\s*```[\w-]*\n([\s\S]*?)\n?```\s*$/);
  return m ? m[1] + "\n" : code;
}

function fileHint(s: BoardSnapshot): string {
  const names = Object.keys(s.files);
  return names.length ? `Files on the board: ${names.join(", ")}.` : "The board has no files yet.";
}

function checkNode(n: any, i: number): string | null {
  if (!n || typeof n !== "object") return `node ${i} must be an object`;
  if (!isStr(n.id)) return `node ${i} needs a string id`;
  if (!isStr(n.label)) return `node "${n.id}" needs a label`;
  if (!NODE_KINDS.includes(n.kind)) return `node "${n.id}" kind must be one of ${NODE_KINDS.join(", ")}`;
  return null;
}

function normalizeNode(n: any): DiagramNode {
  return { id: n.id, label: n.label, kind: n.kind, ...(n.data != null ? { data: String(n.data) } : {}) };
}

export function validateToolCall(tool: BoardToolName, raw: unknown, s: BoardSnapshot): Validation {
  // Some LLM integrations send arguments as a JSON string.
  let a: any = raw ?? {};
  if (typeof a === "string") {
    try {
      a = JSON.parse(a);
    } catch {
      return fail(tool, "arguments must be a JSON object");
    }
  }
  if (typeof a !== "object" || Array.isArray(a)) return fail(tool, "arguments must be an object");

  switch (tool) {
    case "write_code": {
      if (!isStr(a.file)) return fail(tool, "`file` (string) is required, e.g. lib.rs");
      if (typeof a.code !== "string" || a.code.length === 0) return fail(tool, "`code` (string) is required");
      const code = stripFence(a.code);
      const lineCount = code.replace(/\n$/, "").split("\n").length;
      if (lineCount > 25) return fail(tool, `send at most 25 lines per call (got ${lineCount}); build code in small steps`);
      const existing = s.files[a.file]?.lines.length ?? 0;
      let afterLine: number | undefined;
      if (a.afterLine != null) {
        const n = toInt(a.afterLine);
        if (n == null) return fail(tool, "`afterLine` must be a number");
        afterLine = Math.max(0, Math.min(n, existing)); // clamp instead of failing
      }
      return { ok: true, args: { file: a.file.trim(), code, afterLine, language: isStr(a.language) ? a.language : undefined } };
    }

    case "highlight_lines": {
      const f = s.files[a.file];
      if (!f) return fail(tool, `no file "${a.file}". ${fileHint(s)}`);
      let from = toInt(a.from);
      let to = toInt(a.to ?? a.from);
      if (from == null || to == null) return fail(tool, "`from` and `to` must be line numbers");
      if (from > to) [from, to] = [to, from];
      if (from < 1 || from > f.lines.length) return fail(tool, `${a.file} has lines 1-${f.lines.length}`);
      return { ok: true, args: { file: a.file, from, to: Math.min(to, f.lines.length) } };
    }

    case "annotate": {
      const f = s.files[a.file];
      if (!f) return fail(tool, `no file "${a.file}". ${fileHint(s)}`);
      const line = toInt(a.line);
      if (line == null || line < 1 || line > f.lines.length) return fail(tool, `\`line\` must be between 1 and ${f.lines.length}`);
      if (!isStr(a.text)) return fail(tool, "`text` (string) is required");
      // A token that isn't on the line would point at nothing: drop it rather than fail.
      const token = isStr(a.token) && f.lines[line - 1].includes(a.token) ? a.token : undefined;
      return { ok: true, args: { file: a.file, line, token, text: a.text.slice(0, 80) } };
    }

    case "draw_diagram": {
      if (!isStr(a.id)) return fail(tool, "`id` (string) is required");
      if (!Array.isArray(a.nodes) || a.nodes.length === 0) return fail(tool, "`nodes` must be a non-empty array");
      for (let i = 0; i < a.nodes.length; i++) {
        const err = checkNode(a.nodes[i], i);
        if (err) return fail(tool, err);
      }
      const ids = new Set(a.nodes.map((n: any) => n.id));
      const edges: DiagramEdge[] = [];
      for (const e of Array.isArray(a.edges) ? a.edges : []) {
        if (!ids.has(e?.from) || !ids.has(e?.to)) return fail(tool, `edge ${e?.from}->${e?.to} refers to a node that doesn't exist`);
        edges.push({ from: e.from, to: e.to, ...(isStr(e.label) ? { label: e.label } : {}) });
      }
      return { ok: true, args: { id: a.id, nodes: a.nodes.map(normalizeNode), edges } };
    }

    case "update_diagram": {
      const d = s.diagrams[a.id];
      if (!d) {
        const known = Object.keys(s.diagrams);
        return fail(tool, `no diagram "${a.id}". ${known.length ? `Diagrams: ${known.join(", ")}.` : "Call draw_diagram first."}`);
      }
      if (!Array.isArray(a.changes) || a.changes.length === 0) return fail(tool, "`changes` must be a non-empty array");
      const ids = new Set(d.nodes.map((n) => n.id));
      for (const c of a.changes) {
        if (!DIAGRAM_OPS.includes(c?.op)) return fail(tool, `op must be one of ${DIAGRAM_OPS.join(", ")}`);
        if ((c.op === "set_data" || c.op === "remove_node") && !ids.has(c.nodeId)) {
          return fail(tool, `no node "${c.nodeId}" in diagram ${a.id}. Nodes: ${[...ids].join(", ")}`);
        }
        if (c.op === "add_node") {
          const err = checkNode(c.node, 0);
          if (err) return fail(tool, err);
          ids.add(c.node.id);
        }
        if ((c.op === "add_edge" || c.op === "pulse_edge") && (!ids.has(c.edge?.from) || !ids.has(c.edge?.to))) {
          return fail(tool, `edge ${c.edge?.from}->${c.edge?.to} refers to a node that doesn't exist`);
        }
        if (c.op === "remove_node") ids.delete(c.nodeId);
      }
      return { ok: true, args: { id: a.id, changes: a.changes } };
    }

    case "run_terminal":
      if (!isStr(a.command)) return fail(tool, "`command` (string) is required");
      return { ok: true, args: { command: a.command, output: typeof a.output === "string" ? a.output : "" } };

    case "show_concept_card":
      if (!isStr(a.term) || !isStr(a.definition)) return fail(tool, "`term` and `definition` (strings) are required");
      return { ok: true, args: { term: a.term, definition: a.definition } };

    case "clear_board":
      return { ok: true, args: {} };
  }
}

/** Roughly how long a step's animation takes, for scripted playback pacing. */
export function animationMs(tool: BoardToolName, args: any, typingSpeed: number): number {
  switch (tool) {
    case "write_code":
      return String(args?.code ?? "").length * typingSpeed;
    case "draw_diagram":
      return 600;
    case "update_diagram":
      return 400;
    case "run_terminal":
      return 300 + String(args?.output ?? "").length * 4;
    default:
      return 0;
  }
}
