"use client";

import { create } from "zustand";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type NodeKind = "wallet" | "program" | "account" | "pda" | "tx";

export interface DiagramNode {
  id: string;
  label: string;
  kind: NodeKind;
  data?: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface Diagram {
  id: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** Edge key `from->to` currently pulsing, for animations. */
  pulse?: string;
  /** Node ids touched by the latest update (highlighted on the board). */
  changed?: string[];
  /** Bumped on every update so the same node can animate again. */
  version?: number;
}

export type SceneType = "compare" | "stat" | "timeline" | "flow" | "takeaway";

/**
 * An animated explainer scene (show_scene): richer than a diagram, with built-in motion
 * (stacking blocks, ticking counters, travelling packets). `reveal` is how many items
 * (timeline events / flow steps) are visible; update_scene reveals more as the tutor talks.
 */
export interface Scene {
  id: string;
  type: SceneType;
  title?: string;
  data: any;
  reveal: number;
  version: number;
}

export interface BoardFile {
  name: string;
  language: string;
  lines: string[];
}

export interface Annotation {
  file: string;
  line: number;
  token?: string;
  text: string;
}

export interface TerminalEntry {
  command: string;
  output: string;
}

export interface ConceptCard {
  term: string;
  definition: string;
}

/** The visible state of the board. Always derived by replaying the timeline. */
export interface BoardSnapshot {
  files: Record<string, BoardFile>;
  activeFile: string | null;
  highlight: { file: string; from: number; to: number } | null;
  /** Lines written by the most recent write_code, for the typing animation. */
  lastWrite: { file: string; from: number; to: number } | null;
  annotations: Annotation[];
  diagrams: Record<string, Diagram>;
  activeDiagram: string | null;
  terminal: TerminalEntry[];
  cards: ConceptCard[];
  scene: Scene | null;
  /** Which visual the tutor used last: it takes the main area when there's no code. */
  focus: "diagram" | "scene" | null;
}

/** One tool call from the agent (or a scripted lesson) = one step on the timeline. */
export interface BoardStep {
  tool: BoardToolName;
  args: any;
  at: number;
}

export type BoardToolName =
  | "write_code"
  | "highlight_lines"
  | "annotate"
  | "draw_diagram"
  | "update_diagram"
  | "run_terminal"
  | "show_concept_card"
  | "show_scene"
  | "update_scene"
  | "clear_board";

export const emptySnapshot = (): BoardSnapshot => ({
  files: {},
  activeFile: null,
  highlight: null,
  lastWrite: null,
  annotations: [],
  diagrams: {},
  activeDiagram: null,
  terminal: [],
  cards: [],
  scene: null,
  focus: null,
});

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export function applyStep(prev: BoardSnapshot, step: BoardStep): BoardSnapshot {
  const s: BoardSnapshot = { ...prev, lastWrite: null };
  const a = step.args ?? {};

  switch (step.tool) {
    case "write_code": {
      const file: BoardFile = s.files[a.file] ?? {
        name: a.file,
        language: a.language ?? guessLanguage(a.file),
        lines: [],
      };
      const newLines = String(a.code).replace(/\n$/, "").split("\n");
      const at = typeof a.afterLine === "number" ? a.afterLine : file.lines.length;
      const lines = [...file.lines.slice(0, at), ...newLines, ...file.lines.slice(at)];
      s.files = { ...s.files, [a.file]: { ...file, lines } };
      s.activeFile = a.file;
      s.lastWrite = { file: a.file, from: at + 1, to: at + newLines.length };
      s.highlight = { file: a.file, from: at + 1, to: at + newLines.length };
      break;
    }
    case "highlight_lines":
      s.activeFile = a.file;
      s.highlight = { file: a.file, from: a.from, to: a.to };
      break;
    case "annotate":
      s.annotations = [...s.annotations, { file: a.file, line: a.line, token: a.token, text: a.text }];
      break;
    case "draw_diagram":
      s.diagrams = { ...s.diagrams, [a.id]: { id: a.id, nodes: a.nodes ?? [], edges: a.edges ?? [], changed: [], version: 0 } };
      s.activeDiagram = a.id;
      s.focus = "diagram";
      break;
    case "update_diagram": {
      const d = s.diagrams[a.id];
      if (!d) break;
      let nodes = [...d.nodes];
      let edges = [...d.edges];
      let pulse: string | undefined;
      const changed = new Set<string>();
      for (const c of a.changes ?? []) {
        if (c.op === "set_data") {
          nodes = nodes.map((n) => (n.id === c.nodeId ? { ...n, data: c.data } : n));
          changed.add(c.nodeId);
        }
        if (c.op === "add_node" && c.node) {
          nodes.push(c.node);
          changed.add(c.node.id);
        }
        if (c.op === "remove_node") nodes = nodes.filter((n) => n.id !== c.nodeId);
        if (c.op === "add_edge" && c.edge) {
          edges.push(c.edge);
          changed.add(c.edge.to);
        }
        if (c.op === "pulse_edge" && c.edge) {
          pulse = `${c.edge.from}->${c.edge.to}`;
          changed.add(c.edge.from).add(c.edge.to);
        }
      }
      s.diagrams = { ...s.diagrams, [a.id]: { ...d, nodes, edges, pulse, changed: [...changed], version: (d.version ?? 0) + 1 } };
      s.activeDiagram = a.id;
      s.focus = "diagram";
      break;
    }
    case "show_scene":
      s.scene = { id: a.id, type: a.type, title: a.title, data: a.data, reveal: a.reveal, version: 0 };
      s.focus = "scene";
      break;
    case "update_scene": {
      const sc = s.scene;
      if (!sc) break;
      const reveal = a.reveal === "next" ? sc.reveal + 1 : typeof a.reveal === "number" ? a.reveal : sc.reveal;
      s.scene = { ...sc, data: a.set ? { ...sc.data, ...a.set } : sc.data, reveal, version: sc.version + 1 };
      s.focus = "scene";
      break;
    }
    case "run_terminal":
      s.terminal = [...s.terminal, { command: a.command, output: a.output }];
      break;
    case "show_concept_card":
      s.cards = [...s.cards.filter((c) => c.term !== a.term), { term: a.term, definition: a.definition }];
      break;
    case "clear_board":
      return emptySnapshot();
  }
  return s;
}

function guessLanguage(file: string): string {
  if (file.endsWith(".rs")) return "rust";
  if (file.endsWith(".ts") || file.endsWith(".tsx")) return "typescript";
  if (file.endsWith(".toml")) return "toml";
  if (file.endsWith(".sh")) return "bash";
  return "text";
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

interface BoardStore {
  timeline: BoardStep[];
  /** Number of timeline steps currently applied (rewind moves this back). */
  cursor: number;
  snapshot: BoardSnapshot;
  /** ms per character for the typing animation. */
  typingSpeed: number;
  push: (tool: BoardToolName, args: any) => void;
  seek: (cursor: number) => void;
  stepBack: () => void;
  stepForward: () => void;
  setTypingSpeed: (ms: number) => void;
  reset: () => void;
}

const replay = (steps: BoardStep[]) => steps.reduce(applyStep, emptySnapshot());

export const useBoard = create<BoardStore>((set, get) => ({
  timeline: [],
  cursor: 0,
  snapshot: emptySnapshot(),
  typingSpeed: 18,

  push: (tool, args) => {
    const { timeline, cursor, snapshot } = get();
    const step = { tool, args, at: Date.now() };
    // A new step while rewound drops the "future", like an undo stack.
    const next = [...timeline.slice(0, cursor), step];
    set({ timeline: next, cursor: next.length, snapshot: applyStep(snapshot, step) });
  },
  seek: (cursor) => {
    const { timeline } = get();
    const c = Math.max(0, Math.min(cursor, timeline.length));
    set({ cursor: c, snapshot: replay(timeline.slice(0, c)) });
  },
  stepBack: () => get().seek(get().cursor - 1),
  stepForward: () => get().seek(get().cursor + 1),
  setTypingSpeed: (ms) => set({ typingSpeed: ms }),
  reset: () => set({ timeline: [], cursor: 0, snapshot: emptySnapshot() }),
}));

/** Read-only access outside React (used by client tools). */
export const board = {
  push: (tool: BoardToolName, args: any) => useBoard.getState().push(tool, args),
  snapshot: () => useBoard.getState().snapshot,
  typingSpeed: () => useBoard.getState().typingSpeed,
};
