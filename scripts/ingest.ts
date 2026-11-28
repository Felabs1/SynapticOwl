/**
 * Knowledge-base ingestion: Firecrawl → chunk → embed → upsert into Supabase pgvector.
 * Sources with a `urls` list are fetched with one Firecrawl batch scrape (solana.com's docs
 * navigation is built with JavaScript, so a crawl can't discover pages); others are crawled.
 *   npm run ingest                            # all sources in config/sources.json
 *   npm run ingest -- anchor-docs             # one source
 *   npm run ingest -- anchor-docs --limit 15  # small test crawl (saves Firecrawl credits)
 */
import "dotenv/config";
import Firecrawl from "@mendable/firecrawl-js";
import sources from "../config/sources.json";
import { embed } from "../src/lib/embeddings";
import { deleteSource, upsertChunks, type DocChunk } from "../src/lib/vectordb";

const CHUNK_CHARS = 2000;
const OVERLAP_CHARS = 200;
const EMBED_BATCH = 64;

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retry Firecrawl calls that hit the plan's rate limit ("retry after Ns"). */
async function withRateLimit<T>(label: string, fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      const wait = Number(msg.match(/retry after (\d+)s/i)?.[1] ?? 0);
      if (!/rate limit/i.test(msg) || attempt >= 4) throw e;
      const secs = (wait || 20) + 2;
      console.log(`   ⏳ Firecrawl rate limit (${label}); waiting ${secs}s…`);
      await sleep(secs * 1000);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const limitFlag = args.indexOf("--limit");
  const limitOverride = limitFlag >= 0 ? Number(args[limitFlag + 1]) : undefined;
  const only = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--limit");
  if (!process.env.FIRECRAWL_API_KEY || process.env.FIRECRAWL_API_KEY.startsWith("fc-your")) {
    throw new Error("Set FIRECRAWL_API_KEY in .env (firecrawl.dev → API Keys)");
  }
  const firecrawl = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });
  const selected = sources.sources.filter((s) => !only || s.name === only);
  if (!selected.length) throw new Error(`No source named "${only}". Options: ${sources.sources.map((s) => s.name).join(", ")}`);

  for (const src of selected) {
    const limit = limitOverride && limitOverride > 0 ? limitOverride : src.limit;
    const urls: string[] | undefined = (src as { urls?: string[] }).urls?.slice(0, limit);
    const scrapeOptions = { formats: ["markdown" as const], onlyMainContent: true };
    let job;
    if (urls?.length) {
      console.log(`📥 Scraping ${urls.length} ${src.name} pages with Firecrawl (batch)…`);
      job = await withRateLimit(src.name, () =>
        firecrawl.batchScrape(urls, { options: scrapeOptions, ignoreInvalidURLs: true }),
      );
    } else {
      console.log(`📥 Crawling ${src.name} (${src.url}, limit ${limit}) with Firecrawl…`);
      job = await withRateLimit(src.name, () =>
        firecrawl.crawl(src.url, {
          limit,
          includePaths: (src as { includePaths?: string[] }).includePaths,
          scrapeOptions,
        }),
      );
    }

    const chunks: Omit<DocChunk, "embedding">[] = [];
    let skipped = 0;
    for (const doc of job.data ?? []) {
      const status = Number(doc.metadata?.statusCode ?? 200);
      if (!doc.markdown || status >= 400) {
        skipped++;
        continue;
      }
      const url = doc.metadata?.sourceURL ?? doc.metadata?.url ?? src.url;
      const title = doc.metadata?.title as string | undefined;
      for (const content of chunkMarkdown(doc.markdown)) {
        chunks.push({ source: src.name, url, title, content });
      }
    }
    if (job.status !== "completed") console.warn(`⚠️  crawl status: ${job.status}`);
    console.log(
      `✂️  ${(job.data?.length ?? 0) - skipped} pages → ${chunks.length} chunks` +
        (skipped ? ` (${skipped} skipped: not found)` : "") +
        ` · Firecrawl credits used: ${job.creditsUsed ?? "?"}`,
    );
    if (!chunks.length) {
      console.warn("   No content came back; skipping this source (existing chunks kept).");
      continue;
    }

    await deleteSource(src.name); // full refresh per source keeps stale APIs out
    for (let i = 0; i < chunks.length; i += EMBED_BATCH) {
      const batch = chunks.slice(i, i + EMBED_BATCH);
      const vectors = await embed(batch.map((c) => `${c.title ?? ""}\n${c.content}`));
      await upsertChunks(batch.map((c, j) => ({ ...c, embedding: vectors[j] })));
      process.stdout.write(`\r📤 ${Math.min(i + EMBED_BATCH, chunks.length)}/${chunks.length}`);
    }
    console.log(`\n✅ ${src.name} done`);
  }
}

main().catch((e) => {
  console.error("\n❌", e?.message ?? e);
  process.exit(1);
});
