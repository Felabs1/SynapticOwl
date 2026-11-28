# SynapticOwl: notes for Claude

Voice-first Solana tutor for the **Dev3pack Solana hackathon**. An ElevenLabs agent teaches out loud
and drives a live "lesson board" (code, diagrams, terminal) through client tools. A Solana program
records on-chain proof of learning. README.md is the product spec; docs/HACKATHON.md is the
submission checklist. Read both before large changes.

@AGENTS.md

## Stack (decided, don't swap without asking)

- **Web:** Next.js 16 App Router + React 19 + TypeScript, state in zustand. No Tailwind.
- **UI:** ported from Teresia's Figma Make prototype. Shell in `src/components/owl/OwlApp.tsx`
  (landing, lesson workspace, sidebar, voice dock, modals); design CSS in `src/app/owl.css` +
  `theory.css` (keep it as the design source; put additions in `globals.css`). The "anchor"
  lesson is the live board (`src/components/board/*`); other topics are scripted `TheoryBoard`
  lessons from `src/components/owl/lessons.ts`. The scripted counter demo runs from `src/lib/demo.ts`.
- **Voice:** `@elevenlabs/react` v1. Hooks need a `<ConversationProvider>` above them; client tools are passed to the provider.
- **Knowledge base:** Firecrawl crawls the docs → OpenAI-compatible embeddings → **Supabase pgvector**.
  Supabase is a sponsor track, so keep it (also stores `quiz_results`). Not Qdrant.
- **Chain:** Anchor 0.32.1 program in `anchor/`, devnet. Frontend uses `@solana/web3.js` v1 + wallet-adapter
  (Wallet Standard auto-detect; don't add `@solana/wallet-adapter-wallets`, it's huge).

## Commands

- `npm run dev`: app on :3000. `/debug` fires board tools by hand (no voice needed).
- `npm test`: vitest (reducer, tool validation, scripted lesson replay).
- `npm run lint`: `tsc --noEmit`. `npm run build`: production build.
- `cd anchor && cargo check`: compile the program without the Anchor CLI.
- `npm run anchor:build`, `npm run anchor:deploy`: need the Solana CLI + Anchor installed.
- `npm run seed:lessons`: initialize the program + publish `lessons/*.json` on devnet.
- `npm run ingest`: Firecrawl → Supabase.
- `npm run setup:agent`: create/update the ElevenLabs agent from `prompts/persona.md`,
  `config/board-tools.json` and `config/agent-knowledge.json`. Re-run after changing any of them.

Run `npm test && npm run lint` after changing anything in `src/lib/` or `lessons/`.

**npm lockfile trap (npm bug #4828):** adding or moving a dependency with `npm install` can drop
the `node_modules/@rolldown/binding-*` package entries from `package-lock.json`, and then vitest
fails with "Cannot find native binding" for everyone. After changing dependencies, check
`grep -c '"node_modules/@rolldown/binding-' package-lock.json` is about 16; if it's 0, run
`rm -rf node_modules package-lock.json && npm install`.

## How the board works

- Every agent tool call → `src/lib/boardTools.ts` → `validateToolCall` (`src/lib/toolValidation.ts`)
  → `board.push` → pure reducer `applyStep` (`src/lib/board.ts`). The snapshot is always a replay of
  the timeline, which is what makes rewind work. Keep `applyStep` pure.
- Tools return `"ok"` or `"error: <message the LLM can act on>"` immediately; animations run on their own.
  The agent's tools use `expects_response: true` so it sees errors.
- Bad LLM input must never crash the board: fix what's safe (string numbers, ``` fences, clamping),
  reject the rest with a helpful message.

## Keep these in sync

A board tool's name/params live in **four** places: `config/board-tools.json` (registered on the agent),
`src/lib/boardTools.ts`, `src/lib/toolValidation.ts`, and `prompts/persona.md`. Add a case to `board.test.ts` too.

The program client in `src/lib/solana/program.ts` and `scripts/seed-lessons.ts` is **hand-written**
(instruction discriminators, account layouts) so the app builds without an IDL. If you change an
instruction's args, account order or a `state.rs` struct, update those files to match
(discriminator = first 8 bytes of `sha256("global:<ix_name>")` / `sha256("account:<Name>")`).

## Security rules

- Secrets stay server-side: `ELEVENLABS_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TUTOR_SIGNER_SECRET_KEY`.
  Only `NEXT_PUBLIC_*` vars may reach the browser. `tutorSigner.ts` imports `server-only`.
- Agent webhooks (`/api/retrieve`, `/api/quiz-result`) must check the `x-owl-secret` header.
- Completions are only co-signed for scores the **agent** reported via `/api/quiz-result`, never a score sent by the browser.
- Never commit `.env` or keypair JSON files.

## Hackathon must-haves (Solana track)

Unique Rust program deployed to devnet, its address in the README, public repo with setup steps,
demo video < 3 min + live link. Keep the README's top table current.
