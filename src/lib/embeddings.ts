import { env } from "./env";

/** Embed texts with any OpenAI-compatible embeddings endpoint. */
export async function embed(texts: string[]): Promise<number[][]> {
  const base = process.env.EMBEDDINGS_BASE_URL ?? "https://api.openai.com/v1";
  const res = await fetch(`${base}/embeddings`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env("EMBEDDINGS_API_KEY")}`,
    },
    body: JSON.stringify({
      model: process.env.EMBEDDINGS_MODEL ?? "text-embedding-3-small",
      input: texts,
    }),
  });
  if (!res.ok) throw new Error(`Embeddings failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { data: { embedding: number[] }[] };
  return json.data.map((d) => d.embedding);
}
