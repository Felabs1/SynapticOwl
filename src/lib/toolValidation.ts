import type { BoardSnapshot, BoardToolName, DiagramEdge, DiagramNode, NodeKind } from "./board";

/**
 * Validates and normalizes the arguments the LLM sends to a board tool.
 *
 * LLMs regularly send numbers as strings, wrap code in ``` fences, point at lines
 * that don't exist, or update a diagram they never drew. Instead of crashing the
 * board, we fix what is safe to fix and return a short error the agent can read
 * and correct on its next call.
 */

/** `cue`: optional spoken words; the step waits until the tutor says them (see boardTools). */
export type Validation = { ok: true; args: any; cue?: string } | { ok: false; error: string };

const SCENE_TYPES = ["compare", "stat", "timeline", "flow", "takeaway"];
const TAGS = ["good", "bad", "info"];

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
  const cue = isStr(a.cue) ? a.cue.trim().slice(0, 60) : undefined;
  const v = validateArgs(tool, a, s);
  return v.ok && cue ? { ...v, cue } : v;
}

function side(x: any, name: string): string | null {
  if (!x || typeof x !== "object") return `\`${name}\` must be an object { label, value, note?, pace? }`;
  if (!isStr(x.label) || !isStr(String(x.value ?? ""))) return `\`${name}\` needs a label and a value`;
  return null;
}

function validateScene(a: any): Validation {
  const tool = "show_scene";
  if (!isStr(a.id)) return fail(tool, "`id` (string) is required");
  if (!SCENE_TYPES.includes(a.type)) return fail(tool, `type must be one of ${SCENE_TYPES.join(", ")}`);
  const d = a.data ?? {};
  let reveal = 9999;
  switch (a.type) {
    case "compare": {
      const err = side(d.left, "data.left") ?? side(d.right, "data.right");
      if (err) return fail(tool, err);
      const pace = (x: any) => Math.min(60, Math.max(0.2, Number(x?.pace) || 2));
      const norm = (x: any) => ({ label: x.label, value: String(x.value), note: isStr(x.note) ? x.note : undefined, pace: pace(x) });
      return { ok: true, args: { id: a.id, type: a.type, title: a.title, data: { left: norm(d.left), right: norm(d.right), unit: isStr(d.unit) ? d.unit : undefined }, reveal } };
    }
    case "stat": {
      const value = Number(d.value);
      if (!Number.isFinite(value)) return fail(tool, "stat needs data.value (a number)");
      if (!isStr(d.label)) return fail(tool, "stat needs data.label");
      return { ok: true, args: { id: a.id, type: a.type, title: a.title, data: { value, from: Number(d.from) || 0, unit: isStr(d.unit) ? d.unit : "", label: d.label, decimals: Math.min(4, Math.max(0, Number(d.decimals) || 0)) }, reveal } };
    }
    case "timeline": {
      if (!Array.isArray(d.events) || d.events.length === 0) return fail(tool, "timeline needs data.events: [{ date, label, tag? }]");
      for (const e of d.events) if (!isStr(e?.date) || !isStr(e?.label)) return fail(tool, "each timeline event needs a date and a label");
      const events = d.events.slice(0, 8).map((e: any) => ({ date: e.date, label: e.label, tag: TAGS.includes(e.tag) ? e.tag : "info" }));
      reveal = toInt(a.reveal) ?? 1;
      return { ok: true, args: { id: a.id, type: a.type, title: a.title, data: { events }, reveal } };
    }
    case "flow": {
      if (!Array.isArray(d.steps) || d.steps.length < 2) return fail(tool, "flow needs data.steps: at least 2 labels");
      const steps = d.steps.slice(0, 6).map((x: any) => String(x));
      reveal = toInt(a.reveal) ?? steps.length;
      return { ok: true, args: { id: a.id, type: a.type, title: a.title, data: { steps, packet: isStr(d.packet) ? d.packet : undefined }, reveal } };
    }
    case "takeaway":
      if (!isStr(d.text)) return fail(tool, "takeaway needs data.text");
      return { ok: true, args: { id: a.id, type: a.type, title: a.title, data: { text: d.text, highlight: isStr(d.highlight) ? d.highlight : undefined }, reveal } };
  }
  return fail(tool, "unknown scene");
}

function validateArgs(tool: BoardToolName, a: any, s: BoardSnapshot): Validation {
  switch (tool) {
    case "show_scene":
      return validateScene(a);

    case "update_scene": {
      if (!s.scene) return fail(tool, "no scene on the board. Call show_scene first.");
      if (a.reveal !== undefined && a.reveal !== "next" && toInt(a.reveal) == null) return fail(tool, "`reveal` must be a number or \"next\"");
      if (a.set !== undefined && (typeof a.set !== "object" || Array.isArray(a.set))) return fail(tool, "`set` must be an object of scene data fields");
      if (a.reveal === undefined && a.set === undefined) return fail(tool, "pass `reveal` and/or `set`");
      return { ok: true, args: { reveal: a.reveal === "next" ? "next" : a.reveal !== undefined ? toInt(a.reveal) : undefined, set: a.set } };
    }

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
  return fail(tool, "unknown tool");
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
    case "show_scene":
      return 700;
    case "run_terminal":
      return 300 + String(args?.output ?? "").length * 4;
    default:
      return 0;
  }
}
