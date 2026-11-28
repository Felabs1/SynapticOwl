/**
 * Knowledge-base ingestion: Firecrawl crawl → chunk → embed → upsert into Supabase pgvector.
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
    console.log(`📥 Crawling ${src.name} (${src.url}, limit ${limit}) with Firecrawl…`);
    const job = await firecrawl.crawl(src.url, {
      limit,
      includePaths: src.includePaths,
      scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
    });

    const chunks: Omit<DocChunk, "embedding">[] = [];
    for (const doc of job.data ?? []) {
      if (!doc.markdown) continue;
      const url = doc.metadata?.sourceURL ?? doc.metadata?.url ?? src.url;
      const title = doc.metadata?.title as string | undefined;
      for (const content of chunkMarkdown(doc.markdown)) {
        chunks.push({ source: src.name, url, title, content });
      }
    }
    if (job.status !== "completed") console.warn(`⚠️  crawl status: ${job.status}`);
    console.log(`✂️  ${job.data?.length ?? 0} pages → ${chunks.length} chunks (Firecrawl credits used: ${job.creditsUsed ?? "?"})`);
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
