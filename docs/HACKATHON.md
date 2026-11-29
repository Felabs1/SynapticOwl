# Dev3pack Solana Hackathon: Submission Checklist

Tracks we're targeting, and where each requirement lives in the repo.

## 🟣 Solana: Best App Overall ($5,000) + Best Agentic App

| Requirement | Status | Where |
|---|---|---|
| Project name + short description | ✅ | `README.md` header |
| Unique Solana program in Rust (Anchor) | ✅ skeleton | `anchor/programs/synaptic_owl` |
| Deployed to at least devnet | ✅ | `7gNY71Vudz9hXFzxd4KT6w1X7JpvcFKaY9z583QLV8Gx` |
| Program address in README | ✅ | `README.md` header table (Explorer link) |
| Public GitHub repo with README + setup | ⬜ make public | — |
| Demo video (< 3 min) + live demo link | ✅ video: https://youtu.be/NakpB8oa1YE · ✅ live: https://synaptic-owl.vercel.app | `README.md` header table |
| Bonus: considerable use of Solana SDKs | ✅ | `src/lib/solana/*`, wallet adapter, `scripts/seed-lessons.ts` |

**Agentic angle (AI and Solana each do real work):** the AI tutor teaches and *grades*
quizzes, then the backend co-signs an on-chain `Completion` credential with its tutor key.
Lesson scripts are hash-pinned on-chain (verifiable AI content), and XP and streaks live in
learner PDAs.

## 🎙️ ElevenLabs: Best Solana app built with ElevenLabs

Integration path: **Deploy Agents**. The voice tutor is an ElevenLabs Conversational AI agent
with client tools that drive the lesson board, plus server tools for RAG and quiz grading.

- `src/components/VoiceWidget.tsx`: session with signed URL + dynamic `wallet` variable
- `config/board-tools.json`: tools to register on the agent
- `prompts/persona.md`: system prompt

## 🔥 Firecrawl: Best Solana app using Firecrawl

Requirement: integrate Firecrawl and/or Firecrawl Alexandria.

- ✅ `scripts/ingest.ts` scrapes the Solana docs, Anchor docs, cookbook and guides with Firecrawl
  (batch scrape) into Supabase pgvector; `/api/retrieve` searches them for the tutor's `search_docs` tool.
  Verified: "what is a PDA?" → docs/core/pda, "send SOL" → cookbook/send-sol.
- ✅ **Live Firecrawl at question time:** if the knowledge base doesn't cover a question (low match or
  the question's key words missing), `/api/retrieve` runs a Firecrawl search on solana.com / anchor-lang.com,
  scrapes the top pages, answers from them, and stores them, so the knowledge base grows with every new topic.
  Verified: "how does staking work?" → 3 pages fetched live (17s), then served from Supabase (1s).

## ⚡ Supabase: Best Solana app with Supabase

No extra qualification rules beyond building a Solana app that uses Supabase. Supabase does real work here:

- `supabase/migrations/0001_init.sql`: pgvector knowledge base (`doc_chunks` + `match_doc_chunks`)
  and `quiz_results`, the agent-graded scores waiting to be claimed on-chain
- `src/lib/vectordb.ts`, `src/app/api/quiz-result`, `src/app/api/attest`

## Demo video script (< 3 min)

1. (0:00) Hook: "Ask Solana out loud, watch it get built."
2. (0:15) Ask "Teach me a simple smart contract". The board builds the counter while Owl talks.
3. (1:15) Interrupt: "Wait, what's a discriminator?"
4. (1:40) "Quiz me." Owl asks 3 questions and grades them.
5. (2:15) Claim credential → wallet signs → XP and streak update from chain; show the tx on Explorer.
6. (2:45) Architecture slide + tracks.

## Before submitting

- [x] `anchor build && anchor deploy` to devnet; run `anchor keys sync` first so the ID matches
- [x] Update `NEXT_PUBLIC_PROGRAM_ID` and the README address
- [x] `npm run seed:lessons` (initializes config + publishes lesson hashes)
- [ ] Deploy the web app (Vercel) and set the agent's server tool URLs to it
- [ ] Record the video, add links to the README
