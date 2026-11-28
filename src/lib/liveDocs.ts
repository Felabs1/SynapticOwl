import "server-only";
import Firecrawl from "@mendable/firecrawl-js";
import { chunkMarkdown, cleanDocMarkdown } from "./chunking";
import { embed } from "./embeddings";
import { optionalEnv } from "./env";
import { supabase, upsertChunks, type DocChunk } from "./vectordb";

/**
 * Live Firecrawl lookup: when the knowledge base has nothing good for a question, search the
 * official docs with Firecrawl right now, scrape the best pages, and store them in Supabase.
 * The tutor gets fresh docs for this answer, and the knowledge base grows with every
 * question people actually ask.
 */

const DOC_DOMAINS = ["solana.com", "anchor-lang.com"];
const MAX_PAGES = 3;
const LIVE_SOURCE = "live";

export interface LiveLookup {
  searched: boolean;
  pagesAdded: number;
  urls: string[];
  error?: string;
}

export async function liveLookup(query: string): Promise<LiveLookup> {
  const apiKey = optionalEnv("FIRECRAWL_API_KEY");
  if (!apiKey || apiKey.startsWith("fc-your")) return { searched: false, pagesAdded: 0, urls: [], error: "Firecrawl not configured" };

  try {
    const firecrawl = new Firecrawl({ apiKey });
    const found = await firecrawl.search(`${query} Solana`, {
      limit: MAX_PAGES,
      includeDomains: DOC_DOMAINS,
      scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
    });
    const pages = (found.web ?? [])
      .map((d: any) => ({
        url: d.metadata?.sourceURL ?? d.metadata?.url ?? d.url,
        title: (d.metadata?.title ?? d.title) as string | undefined,
        markdown: d.markdown as string | undefined,
      }))
      .filter((p) => p.url && p.markdown);

    // Skip pages we already have (from the initial ingest or an earlier lookup).
    const { data: known } = await supabase()
      .from("doc_chunks")
      .select("url")
      .in("url", pages.map((p) => p.url));
    const knownUrls = new Set((known ?? []).map((k: { url: string }) => k.url));
    const fresh = pages.filter((p) => !knownUrls.has(p.url));

    const chunks: Omit<DocChunk, "embedding">[] = fresh.flatMap((p) =>
      chunkMarkdown(cleanDocMarkdown(p.markdown!)).map((content) => ({ source: LIVE_SOURCE, url: p.url, title: p.title, content })),
    );
    if (chunks.length) {
      const vectors = await embed(chunks.map((c) => `${c.title ?? ""}\n${c.content}`));
      await upsertChunks(chunks.map((c, i) => ({ ...c, embedding: vectors[i] })));
    }
    return { searched: true, pagesAdded: fresh.length, urls: pages.map((p) => p.url) };
  } catch (e) {
    // Rate limits / outages must never break the tutor's answer: fall back to what we have.
    return { searched: true, pagesAdded: 0, urls: [], error: e instanceof Error ? e.message : String(e) };
  }
}
