/**
 * Splitting scraped doc pages into chunks for the vector database.
 * Shared by the ingest script (scripts/ingest.ts) and live Firecrawl lookups (liveDocs.ts).
 */

export const CHUNK_CHARS = 2000;
export const OVERLAP_CHARS = 200;

/** Drop boilerplate that every solana.com page starts with, so it doesn't pollute search. */
export function cleanDocMarkdown(md: string): string {
  const text = md.trimStart();
  // The banner is a quote block ("> **Documentation Index** ... > Use this file ..."): drop
  // all of its leading "> " lines.
  const cleaned = /^>\s*\*\*Documentation Index\*\*/.test(text) ? text.replace(/^(?:>.*(?:\n|$))+/, "") : text;
  return cleaned.replace(/\n{3,}/g, "\n\n").trim();
}

/** Split markdown into ~CHUNK_CHARS pieces on heading/paragraph boundaries, never inside a code block. */
export function chunkMarkdown(md: string): string[] {
  const blocks: string[] = [];
  let buf = "";
  let inCode = false;
  for (const line of md.split("\n")) {
    if (line.trimStart().startsWith("```")) inCode = !inCode;
    const boundary = !inCode && (line.startsWith("#") || line.trim() === "");
    if (boundary && buf.length >= CHUNK_CHARS) {
      blocks.push(buf.trim());
      buf = buf.slice(-OVERLAP_CHARS); // carry a little context forward
    }
    buf += line + "\n";
  }
  if (buf.trim()) blocks.push(buf.trim());
  return blocks.filter((b) => b.length > 80);
}
