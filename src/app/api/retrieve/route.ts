import { NextResponse } from "next/server";
import { checkAgentSecret } from "@/lib/env";
import { search } from "@/lib/vectordb";

/** Server tool `search_docs`: RAG over the Firecrawl-ingested Solana/Anchor docs. */
export async function POST(req: Request) {
  if (!checkAgentSecret(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { query } = (await req.json()) as { query?: string };
  if (!query) return NextResponse.json({ error: "query is required" }, { status: 400 });

  const matches = await search(query, 5);
  // Keep the payload small: the LLM only needs content + source to ground its answer.
  return NextResponse.json({
    results: matches.map((m) => ({ source: m.url, title: m.title, content: m.content })),
  });
}
