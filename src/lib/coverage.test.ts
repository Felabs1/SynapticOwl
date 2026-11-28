import { describe, expect, it } from "vitest";
import { keywordCoverage, MIN_KEYWORD_COVERAGE } from "./coverage";

describe("keywordCoverage (decides when to look docs up live with Firecrawl)", () => {
  it("covered: the question's key words are in the results", () => {
    expect(keywordCoverage("what is a program derived address?", "A Program Derived Address (PDA) is an address…").coverage).toBe(1);
  });
  it("not covered: generic overview text without the key words", () => {
    const c = keywordCoverage("how does staking work and what do delegators earn?", "Solana core concepts: accounts, programs, transactions.");
    expect(c.coverage).toBeLessThan(MIN_KEYWORD_COVERAGE);
  });
  it("matches word forms: staking ~ stake, delegators ~ delegate", () => {
    expect(keywordCoverage("staking delegators", "you can stake SOL and delegate it to a validator").coverage).toBe(1);
  });
  it("ignores filler words", () => {
    expect(keywordCoverage("what does Solana mean", "anything").words).toEqual([]);
  });
});
