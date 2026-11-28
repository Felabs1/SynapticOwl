/**
 * Similarity alone can't tell "covered" from "not covered": a generic overview page can score
 * higher than the right answer. So also require the question's key words to appear in the
 * results (e.g. "staking" scored 0.55 against docs/core but none of its key words were there).
 */
export const MIN_KEYWORD_COVERAGE = 0.5;
const STOPWORDS = new Set(
  "what when where which while about does doing work works much many need needs have with from that this there their they them into your yours solana explain tell show mean means difference between should would could will make made using used".split(" "),
);
const stem = (w: string) => w.replace(/(ing|ers|er|ed|es|s)$/, "").slice(0, 6);

/** Share of the question's key words (stemmed) found in the given text. */
export function keywordCoverage(query: string, text: string): { coverage: number; words: string[] } {
  const words = [...new Set((query.toLowerCase().match(/[a-z0-9-]{4,}/g) ?? []).filter((w) => !STOPWORDS.has(w)).map(stem))];
  if (!words.length) return { coverage: 1, words };
  const hay = text.toLowerCase();
  return { coverage: words.filter((w) => hay.includes(w)).length / words.length, words };
}
