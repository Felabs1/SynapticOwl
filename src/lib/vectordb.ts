import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";
import { embed } from "./embeddings";

let client: SupabaseClient | null = null;

/** Server-only Supabase client (service role). Never import from client components. */
export function supabase(): SupabaseClient {
  client ??= createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  return client;
}

export interface DocChunk {
  source: string;
  url: string;
  title?: string;
  content: string;
  embedding: number[];
  anchor_version?: string;
}

export interface Match {
  url: string;
  title: string | null;
  content: string;
  similarity: number;
}

export async function upsertChunks(chunks: DocChunk[]) {
  const { error } = await supabase().from("doc_chunks").insert(chunks);
  if (error) throw error;
}

export async function deleteSource(source: string) {
  const { error } = await supabase().from("doc_chunks").delete().eq("source", source);
  if (error) throw error;
}

export async function search(query: string, k = 5): Promise<Match[]> {
  const [embedding] = await embed([query]);
  const { data, error } = await supabase().rpc("match_doc_chunks", {
    query_embedding: embedding,
    match_count: k,
  });
  if (error) throw error;
  return data as Match[];
}
