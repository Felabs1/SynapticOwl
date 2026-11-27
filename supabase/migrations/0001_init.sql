-- Knowledge base for RAG + quiz results awaiting on-chain attestation.
create extension if not exists vector;

create table if not exists doc_chunks (
  id bigserial primary key,
  source text not null,
  url text not null,
  title text,
  content text not null,
  embedding vector(1536) not null,
  anchor_version text,
  last_updated timestamptz not null default now()
);

create index if not exists doc_chunks_embedding_idx
  on doc_chunks using hnsw (embedding vector_cosine_ops);

create or replace function match_doc_chunks(
  query_embedding vector(1536),
  match_count int default 5
)
returns table (id bigint, url text, title text, content text, similarity float)
language sql stable
as $$
  select id, url, title, content, 1 - (embedding <=> query_embedding) as similarity
  from doc_chunks
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- Written by the agent's submit_quiz_result tool, read by /api/attest.
create table if not exists quiz_results (
  id bigserial primary key,
  wallet text not null,
  lesson_id int not null,
  score int not null check (score between 0 and 100),
  summary text,
  transcript_hash text not null,
  claimed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists quiz_results_wallet_lesson_idx on quiz_results (wallet, lesson_id);

-- Only the service role (server) touches these tables.
alter table doc_chunks enable row level security;
alter table quiz_results enable row level security;
