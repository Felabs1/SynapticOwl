import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBoard } from "./board";
import { boardTools, flushHeldSteps } from "./boardTools";
import { speech } from "./speech";

const say = (text: string) => text.split(" ").forEach((w) => speech.word(w));
const scene = () => useBoard.getState().snapshot.scene;

describe("cue-timed board steps", () => {
  beforeEach(async () => {
    await boardTools.clear_board({});
    useBoard.getState().reset();
  });

  it("holds a visual until the tutor says its cue words", async () => {
    const r = await boardTools.show_scene({
      id: "speed",
      type: "compare",
      cue: "ten minutes",
      data: { left: { label: "Bitcoin", value: "~10 min", pace: 20 }, right: { label: "Solana", value: "~0.4 s", pace: 0.4 } },
    });
    expect(r).toBe("ok");
    expect(scene()).toBeNull();
    say("Bitcoin adds a block about every");
    expect(scene()).toBeNull();
    say("ten minutes.");
    expect(scene()?.id).toBe("speed");
  });

  it("only matches words spoken after the step was queued", async () => {
    say("ten minutes");
    await boardTools.show_scene({ id: "s", type: "stat", cue: "ten minutes", data: { value: 10, label: "minutes" } });
    expect(scene()).toBeNull();
    say("about ten minutes");
    expect(scene()?.id).toBe("s");
  });

  it("keeps order: later steps wait behind a held one", async () => {
    await boardTools.show_scene({ id: "flow", type: "flow", reveal: 1, cue: "take turns", data: { steps: ["A", "B", "C"] } });
    await boardTools.update_scene({ reveal: "next" }); // validated against the queued scene
    expect(scene()).toBeNull();
    say("validators take turns");
    expect(scene()?.reveal).toBe(2);
  });

  it("never gets stuck: held steps land on flush (tutor stopped talking)", async () => {
    await boardTools.show_scene({ id: "t", type: "takeaway", cue: "never said", data: { text: "Speed is a design choice." } });
    expect(scene()).toBeNull();
    flushHeldSteps();
    expect(scene()?.id).toBe("t");
  });

  it("lands on timeout if the cue is never heard", async () => {
    vi.useFakeTimers();
    await boardTools.show_scene({ id: "late", type: "stat", cue: "nobody says this", data: { value: 1, label: "x" } });
    vi.advanceTimersByTime(10_000);
    expect(scene()?.id).toBe("late");
    vi.useRealTimers();
  });

  it("rejects bad scenes with a helpful error", async () => {
    expect(await boardTools.show_scene({ id: "x", type: "pie", data: {} })).toMatch(/type must be one of/);
    expect(await boardTools.show_scene({ id: "x", type: "timeline", data: {} })).toMatch(/events/);
    expect(await boardTools.update_scene({ reveal: "next" })).toMatch(/show_scene first/);
  });
});
