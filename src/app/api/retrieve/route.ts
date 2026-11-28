import { NextResponse } from "next/server";
import { checkAgentSecret } from "@/lib/env";
import { liveLookup } from "@/lib/liveDocs";
import { search } from "@/lib/vectordb";
import { keywordCoverage, MIN_KEYWORD_COVERAGE } from "@/lib/coverage";

/**
 * Server tool `search_docs`: RAG over the Solana / Anchor docs.
 *  1. Search the knowledge base (docs scraped with Firecrawl, in Supabase pgvector).
 *  2. If nothing matches well, look the question up LIVE with Firecrawl (official docs only),
 *     store the new pages, and search again, so the answer is grounded either way.
 */

/** Below this cosine similarity a match is off-topic (good matches score ~0.5–0.7). */
const WEAK_MATCH = 0.4;
/** Don't keep the tutor waiting forever on a live lookup. */
const LIVE_TIMEOUT_MS = 15_000;

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!checkAgentSecret(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { query } = (await req.json()) as { query?: string };
  if (!query) return NextResponse.json({ error: "query is required" }, { status: 400 });

  const t0 = Date.now();
  let matches = await search(query, 5);
  const best = matches[0]?.similarity ?? 0;
  const { coverage } = keywordCoverage(query, matches.slice(0, 3).map((m) => `${m.title ?? ""} ${m.content}`).join(" "));
  const needsLive = best < WEAK_MATCH || coverage < MIN_KEYWORD_COVERAGE;

  let live: Awaited<ReturnType<typeof liveLookup>> | null = null;
  if (needsLive) {
    live = await Promise.race([
      liveLookup(query),
      new Promise<null>((r) => setTimeout(() => r(null), LIVE_TIMEOUT_MS)),
    ]);
    if (live?.pagesAdded) matches = await search(query, 5);
  }

  console.log(
    `[search_docs] "${query.slice(0, 60)}" best=${best.toFixed(2)} keywords=${Math.round(coverage * 100)}%` +
      (live === null && needsLive ? " live=timeout" : live ? ` live=+${live.pagesAdded} pages${live.error ? ` (${live.error})` : ""}` : "") +
      ` ${Date.now() - t0}ms`,
  );

  // Keep the payload small: the LLM only needs content + source to ground its answer.
  return NextResponse.json({
    results: matches.map((m) => ({ source: m.url, title: m.title, content: m.content })),
    liveLookup: live ? { pagesAdded: live.pagesAdded, sources: live.urls } : undefined,
  });
}
