import { describe, expect, it } from "vitest";
import { speech, stripAudioTags, useSpeech } from "./speech";

describe("audio tags never reach captions or text", () => {
  it("strips expressive tags from text", () => {
    expect(stripAudioTags("That's right, it's a [happy] very small fraction")).toBe("That's right, it's a very small fraction");
    expect(stripAudioTags("[slow] Always ask what it costs. [laughs softly] Nice.")).toBe("Always ask what it costs. Nice.");
  });
  it("skips tags in live voice alignment (captions)", () => {
    speech.reset();
    const text = "it's a [happy] tiny fee";
    speech.alignment(text.split(""), text.split("").map(() => 0));
    return new Promise<void>((done) =>
      setTimeout(() => {
        expect(useSpeech.getState().words).toEqual(["it's", "a", "tiny", "fee"]);
        done();
      }, 20),
    );
  });
});
