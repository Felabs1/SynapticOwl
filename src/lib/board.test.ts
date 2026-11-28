import { describe, expect, it } from "vitest";
import { applyStep, emptySnapshot, type BoardSnapshot, type BoardToolName } from "./board";
import { validateToolCall } from "./toolValidation";
import lesson from "../../lessons/counter-program.json";

/** Validate + apply, the same path a live agent tool call takes. */
function run(s: BoardSnapshot, tool: BoardToolName, args: unknown): BoardSnapshot {
  const v = validateToolCall(tool, args, s);
  if (!v.ok) throw new Error(v.error);
  return applyStep(s, { tool, args: v.args, at: 0 });
}

const withFile = (lines: string[]) =>
  run(emptySnapshot(), "write_code", { file: "lib.rs", code: lines.join("\n") + "\n" });

describe("board reducer", () => {
  it("appends code and highlights the new lines", () => {
    let s = withFile(["a", "b"]);
    s = run(s, "write_code", { file: "lib.rs", code: "c\n" });
    expect(s.files["lib.rs"].lines).toEqual(["a", "b", "c"]);
    expect(s.highlight).toEqual({ file: "lib.rs", from: 3, to: 3 });
  });

  it("inserts code after a given line", () => {
    const s = run(withFile(["a", "c"]), "write_code", { file: "lib.rs", code: "b\n", afterLine: 1 });
    expect(s.files["lib.rs"].lines).toEqual(["a", "b", "c"]);
    expect(s.lastWrite).toEqual({ file: "lib.rs", from: 2, to: 2 });
  });

  it("animates diagram state changes", () => {
    let s = run(emptySnapshot(), "draw_diagram", {
      id: "d",
      nodes: [{ id: "acct", label: "Counter", kind: "account", data: "count: 0" }],
      edges: [],
    });
    s = run(s, "update_diagram", { id: "d", changes: [{ op: "set_data", nodeId: "acct", data: "count: 1" }] });
    expect(s.diagrams.d.nodes[0].data).toBe("count: 1");
  });

  it("marks the nodes an update touched, so the board can highlight them", () => {
    let s = run(emptySnapshot(), "draw_diagram", {
      id: "d",
      nodes: [
        { id: "you", label: "You", kind: "wallet" },
        { id: "tx", label: "Tx", kind: "tx" },
      ],
      edges: [{ from: "you", to: "tx" }],
    });
    expect(s.diagrams.d.changed).toEqual([]);
    s = run(s, "update_diagram", { id: "d", changes: [{ op: "pulse_edge", edge: { from: "you", to: "tx" } }] });
    expect(s.diagrams.d.changed).toEqual(["you", "tx"]);
    expect(s.diagrams.d.version).toBe(1);
    s = run(s, "update_diagram", { id: "d", changes: [{ op: "set_data", nodeId: "tx", data: "signed" }] });
    expect(s.diagrams.d.changed).toEqual(["tx"]);
    expect(s.diagrams.d.version).toBe(2);
  });

  it("clear_board empties everything", () => {
    expect(run(withFile(["a"]), "clear_board", {})).toEqual(emptySnapshot());
  });
});

describe("tool validation", () => {
  const s = withFile(["use anchor_lang::prelude::*;", "pub count: u64,"]);
  const err = (tool: BoardToolName, args: unknown) => {
    const v = validateToolCall(tool, args, s);
    return v.ok ? null : v.error;
  };

  it.each([
    ["write_code", { code: "x" }, /file/],
    ["write_code", { file: "a.rs" }, /code/],
    ["highlight_lines", { file: "main.rs", from: 1, to: 1 }, /no file "main.rs".*lib\.rs/],
    ["highlight_lines", { file: "lib.rs", from: 9, to: 9 }, /lines 1-2/],
    ["annotate", { file: "lib.rs", line: 0, text: "x" }, /between 1 and 2/],
    ["update_diagram", { id: "nope", changes: [] }, /draw_diagram first/],
    ["draw_diagram", { id: "d", nodes: [{ id: "a", label: "A", kind: "blob" }] }, /kind must be/],
    ["draw_diagram", { id: "d", nodes: [{ id: "a", label: "A", kind: "wallet" }], edges: [{ from: "a", to: "b" }] }, /doesn't exist/],
    ["run_terminal", {}, /command/],
  ] as const)("rejects %s %j", (tool, args, pattern) => {
    expect(err(tool, args)).toMatch(pattern);
  });

  it("rejects whole-file dumps", () => {
    expect(err("write_code", { file: "a.rs", code: "x\n".repeat(40) })).toMatch(/at most 25 lines/);
  });

  it("accepts numbers sent as strings and swapped ranges", () => {
    const v = validateToolCall("highlight_lines", { file: "lib.rs", from: "2", to: "1" }, s);
    expect(v).toEqual({ ok: true, args: { file: "lib.rs", from: 1, to: 2 } });
  });

  it("accepts arguments sent as a JSON string", () => {
    expect(validateToolCall("run_terminal", '{"command":"ls"}', s).ok).toBe(true);
  });

  it("strips markdown code fences", () => {
    const v = validateToolCall("write_code", { file: "a.rs", code: "```rust\nfn main() {}\n```" }, s);
    expect(v.ok && v.args.code).toBe("fn main() {}\n");
  });

  it("clamps afterLine and drops a token that isn't on the line", () => {
    const w = validateToolCall("write_code", { file: "lib.rs", code: "x", afterLine: 50 }, s);
    expect(w.ok && w.args.afterLine).toBe(2);
    const a = validateToolCall("annotate", { file: "lib.rs", line: 2, token: "u128", text: "size" }, s);
    expect(a.ok && a.args.token).toBeUndefined();
  });
});

describe("scripted lessons", () => {
  it("counter-program.json replays cleanly through validation", () => {
    let s = emptySnapshot();
    for (const step of lesson.steps) {
      if (step.tool) s = run(s, step.tool as BoardToolName, step.args);
    }
    const code = s.files["lib.rs"].lines;
    expect(code[0]).toBe("use anchor_lang::prelude::*;");
    expect(code[2]).toMatch(/^declare_id!/); // the "filled in after deploy" annotation targets line 3
    expect(s.annotations[0]).toMatchObject({ line: 3 });
    expect(s.diagrams.counter.nodes.find((n) => n.id === "acct")?.data).toBe("count: 2");
  });
});
