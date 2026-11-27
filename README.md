# SynapticOwl 🦉🎙️

> **Your personal, on-demand Web3 lecturer.** Ask about Solana out loud. SynapticOwl explains it like your favorite tech YouTuber and **builds the lesson on screen as it talks**: it writes code line by line, draws diagrams, and runs commands in step with what it's saying.

![Status](https://img.shields.io/badge/status-beta-orange)
![Voice](https://img.shields.io/badge/voice-ElevenLabs-black)
![Chain](https://img.shields.io/badge/chain-Solana-9945FF)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 📖 Table of Contents

- [SynapticOwl 🦉🎙️](#synapticowl-️)
  - [📖 Table of Contents](#-table-of-contents)
  - [🤔 What is this?](#-what-is-this)
  - [✨ Features](#-features)
  - [🎬 Visual Lessons: Watch It Get Built](#-visual-lessons-watch-it-get-built)
    - [Example: Writing your first smart contract](#example-writing-your-first-smart-contract)
    - [What can appear on screen](#what-can-appear-on-screen)
    - [How voice and visuals stay in sync](#how-voice-and-visuals-stay-in-sync)
    - [Controlling the lesson](#controlling-the-lesson)
  - [🛠️ How it works under the hood](#️-how-it-works-under-the-hood)
    - [Request flow](#request-flow)
  - [🚀 Getting Started](#-getting-started)
    - [Prerequisites](#prerequisites)
    - [1. Clone and install](#1-clone-and-install)
    - [2. Configure your environment](#2-configure-your-environment)
    - [3. Load the Solana docs into your vector database](#3-load-the-solana-docs-into-your-vector-database)
    - [4. Set up the ElevenLabs agent](#4-set-up-the-elevenlabs-agent)
    - [5. Run it](#5-run-it)
  - [🎭 Customizing the Persona](#-customizing-the-persona)
    - [Board rules (keep these in any persona)](#board-rules-keep-these-in-any-persona)
  - [📝 Interactive Quizzing](#-interactive-quizzing)
  - [📁 Project Structure](#-project-structure)
  - [🔄 Keeping the Knowledge Base Fresh](#-keeping-the-knowledge-base-fresh)
  - [🩺 Troubleshooting](#-troubleshooting)
  - [🗺️ Roadmap](#️-roadmap)
  - [🤝 Contributing](#-contributing)
  - [📄 License](#-license)

---

## 🤔 What is this?

You don't have to dig through dense documentation or scrub through a 40-minute YouTube video to find one answer. **Just ask SynapticOwl.**

SynapticOwl is a **voice-first AI teacher with a live lesson board**. You speak and it answers out loud, in a voice from **ElevenLabs** that sounds like a real person explaining things over a cup of coffee. It doesn't just talk at you, either. While it explains, the board fills in:

- 🦀 a smart contract gets **written line by line** in an editor as each line is explained,
- 🗺️ diagrams of **accounts, PDAs, and transactions** get drawn while the tutor describes them,
- 💻 a terminal shows the **build, deploy, and test** commands running.

It's like watching a coding tutorial video where you can interrupt the instructor at any moment and ask *"wait, why did you write that?"*

---

## ✨ Features

| Feature | Description |
|---|---|
| 🎙️ **Voice-First Learning** | Hit the mic and ask a question. No typing required. |
| 🧑‍💻 **Live Code Writing** | Code is typed into an editor step by step, with each new line highlighted while the tutor explains it. |
| 🗺️ **Live Diagrams** | Accounts, PDAs, transactions, and validator concepts are drawn and animated while they're explained. |
| 💻 **Simulated Terminal** | `anchor build`, `anchor deploy`, and test output appear at the moment the tutor talks about them. |
| 📚 **Up-to-Date Knowledge** | Answers come from the official Solana docs, so you learn current standards and not outdated patterns. |
| 🎭 **Customizable Persona** | Choose a strict university professor or a hype-man crypto YouTuber by editing the system prompt. |
| 📝 **Interactive Quizzing** | Ask the tutor to quiz you after a lesson. Questions can point at the code on the board. |
| ⏪ **Rewind and Replay** | Step backward through the board to see how the code looked at any point in the lesson. |

---

## 🎬 Visual Lessons: Watch It Get Built

Talking about code without seeing it doesn't work. When you ask SynapticOwl to teach you something, it **builds the answer on the lesson board while it speaks**, one step at a time, the way a good instructor writes on a whiteboard.

### Example: Writing your first smart contract

> 🎤 **You:** *"Teach me how to write a simple smart contract on Solana."*

The tutor decides to build a **counter program** with Anchor. The table shows what you hear and what you see at each step:

| # | 🗣️ What the tutor says | 🖥️ What happens on screen |
|---|---|---|
| 1 | "On Solana, smart contracts are called *programs*. We'll build a counter that stores a number and bumps it up by one. First, the diagram." | 🗺️ A diagram draws itself: a **User** wallet box, an arrow to a **Counter Program** box, and an arrow from that to a **Counter Account** box holding `count: 0`. |
| 2 | "Here's the key idea: the program holds *no data*. The number lives in a separate account. Let's start writing." | The diagram slides to the side. An empty `lib.rs` editor opens. |
| 3 | "We pull in Anchor, the framework that does the heavy lifting for us." | ⌨️ Types: `use anchor_lang::prelude::*;` (highlighted) |
| 4 | "Every program has an on-chain address. This is its ID." | ⌨️ Types: `declare_id!("...");` A label appears next to it: *"filled in after deploy"*. |
| 5 | "Now the program itself. The `#[program]` macro marks where our instructions live." | ⌨️ Types the `#[program] pub mod counter { ... }` block, leaving the body empty. |
| 6 | "Instruction one: `initialize`. It sets the count to zero." | ⌨️ Types the `initialize` function line by line. In the diagram, the Counter Account box **appears** with `count: 0`. |
| 7 | "Instruction two: `increment`. It adds one." | ⌨️ Types the `increment` function. `+= 1` **flashes** in the editor, and in the diagram `count: 0` → `count: 1`. |
| 8 | "Now we describe the data. Our account stores a single `u64`." | ⌨️ Types `#[account] pub struct Counter { pub count: u64 }`. A callout points at `u64`: *"8 bytes"*. |
| 9 | "Here's the part beginners trip on: the accounts struct. Space is 8 bytes for Anchor's discriminator plus 8 for our number." | ⌨️ Types the `Initialize` accounts struct. `space = 8 + 8` gets a **two-part annotation**: *"discriminator"* and *"count"*. |
| 10 | "The user pays for that storage, so they have to sign, and the account is `mut` because their balance changes." | 🗺️ An animated arrow carries SOL from **User** to **Counter Account**, labelled *"rent"*. In the editor, `payer = user` and `Signer` are highlighted. |
| 11 | "Let's build it." | 💻 The terminal opens and runs `anchor build` → ✅ `Build successful` |
| 12 | "And test it: call `initialize`, then `increment` twice." | 💻 Test output appears line by line. In the diagram, the count ticks `0 → 1 → 2`. |
| 13 | "That's a full Solana program. Want me to quiz you on it, or should we add a `decrement`?" | The finished, fully highlighted contract stays on the board. |

At the end, the board shows the complete program, built in front of you:

```rust
use anchor_lang::prelude::*;

declare_id!("YourProgramIdHere11111111111111111111111111");

#[program]
pub mod counter {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        ctx.accounts.counter.count = 0;
        Ok(())
    }

    pub fn increment(ctx: Context<Increment>) -> Result<()> {
        ctx.accounts.counter.count += 1;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(init, payer = user, space = 8 + 8)]
    pub counter: Account<'info, Counter>,
    #[account(mut)]
    pub user: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Increment<'info> {
    #[account(mut)]
    pub counter: Account<'info, Counter>,
}

#[account]
pub struct Counter {
    pub count: u64,
}
```

You can interrupt at any point. For example, during step 9:

> 🎤 **You:** *"Wait, what's a discriminator?"*
>
> The tutor pauses the build, zooms into `space = 8 + 8`, draws a small diagram of an account's bytes (`[8-byte discriminator][8-byte count]`), explains it, and then picks up where it left off.

### What can appear on screen

The lesson board has a set of visual building blocks that the tutor can use:

| Block | What it does | Example use |
|---|---|---|
| 🧑‍💻 **Code editor** | Types code with syntax highlighting, inserts lines in the middle, highlights ranges, and shows diffs when code changes | Writing a program, refactoring `increment` to check for overflow |
| 📌 **Annotations** | Callouts, arrows, and labels attached to specific lines or tokens in the code | Explaining `space = 8 + 8`, `Signer`, or `mut` |
| 🗺️ **Diagrams** | Boxes and arrows for accounts, programs, PDAs, and transactions, with animated state changes | How a PDA is derived, what a transaction contains |
| 💻 **Terminal** | Shows commands and their output, typed in real time | `solana-keygen new`, `anchor build`, `anchor test` |
| 📊 **Comparison panels** | Side-by-side views | Ethereum vs. Solana storage models, native Rust vs. Anchor |
| 🧩 **Concept cards** | A short definition card pinned to the side of the board | "Rent", "Lamports", "Proof of History" |

### How voice and visuals stay in sync

The visuals are driven by the same AI that's talking. They aren't canned animations playing in the background.

1. **The tutor has drawing tools.** The ElevenLabs agent is given **client tools** such as `write_code`, `highlight_lines`, `annotate`, `draw_diagram`, `update_diagram`, and `run_terminal`. These tools run in your browser.
2. **It calls a tool, then talks about it.** The persona prompt tells the tutor to put each step on the board *before* explaining it. That way the line is already appearing as the sentence about it starts.
3. **The frontend animates the result.** When `write_code` is called, the editor doesn't paste the code. It types it out at a speed matched to speech, and highlights the new lines until the next step.
4. **The board remembers everything.** Each tool call is saved as a step on a lesson timeline, which makes rewind, replay, and "show me that again" possible.
5. **Grounded code.** The code the tutor writes is based on retrieved Solana and Anchor docs (see [RAG](#-how-it-works-under-the-hood)), so you see current syntax, not something hallucinated.

```
 🎤 "Teach me a smart contract"
        │
        ▼
 ┌──────────────────────┐    tool call: write_code({ file: "lib.rs", code: "use anchor_lang..." })
 │  ElevenLabs Agent    │ ──────────────────────────────────────────────────────────┐
 │  (LLM + persona)     │                                                           ▼
 └──────────┬───────────┘                                            ┌───────────────────────────┐
            │ 🔊 "We pull in Anchor, the framework that..."          │  🖥️ Lesson Board (browser) │
            ▼                                                        │  ⌨️ types code line by line│
       Your speakers  ◀──────────── same moment ───────────────────▶ │  📌 highlights + annotates │
                                                                     │  🗺️ animates diagrams      │
                                                                     └───────────────────────────┘
```

Here's an example of registering the board tools on the client:

```ts
// src/lib/boardTools.ts
import { board } from "./board";

export const boardTools = {
  write_code: async ({ file, code, afterLine }) => {
    await board.editor.type(file, code, { afterLine, speed: "speech" });
    return "ok";
  },
  highlight_lines: async ({ file, from, to }) => {
    board.editor.highlight(file, from, to);
    return "ok";
  },
  annotate: async ({ file, line, token, text }) => {
    board.editor.annotate(file, { line, token, text });
    return "ok";
  },
  draw_diagram: async ({ id, nodes, edges }) => {
    await board.diagram.draw(id, nodes, edges);
    return "ok";
  },
  update_diagram: async ({ id, changes }) => {
    await board.diagram.animate(id, changes);
    return "ok";
  },
  run_terminal: async ({ command, output }) => {
    await board.terminal.run(command, output);
    return "ok";
  },
};
```

```ts
// src/components/VoiceWidget.tsx (simplified)
await conversation.startSession({
  agentId: process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID,
  clientTools: boardTools,
});
```

> 💡 Each tool also has to be registered as a **client tool** in the ElevenLabs agent settings, with the same name and parameters, so the agent knows it can call it.

### Controlling the lesson

You can steer the board with your voice:

| Say... | What happens |
|---|---|
| *"Slow down."* / *"Speed up."* | Changes the typing speed and the pace of the explanation |
| *"Go back to the accounts struct."* | Scrolls and highlights that section, and the tutor explains it again |
| *"Show me that diagram again."* | Brings the diagram back to the front and replays its animation |
| *"What would break if I removed `mut`?"* | Shows a diff with the change and the compile error you'd get |
| *"Just show me the final code."* | Skips the step-by-step build and shows the finished file |

You can also use the on-screen controls: ⏯️ pause/resume, ⏪ step back, ⏩ step forward, and 📋 copy code.

---

## 🛠️ How it works under the hood

SynapticOwl combines four pieces:

| Layer | Role | Tech |
|---|---|---|
| 🧠 **The Brain** | A large language model acts as the teacher. A custom persona prompt keeps its answers engaging and easy to follow, and tells it to build visuals step by step. | Any LLM supported by ElevenLabs Conversational AI |
| 📖 **The Textbook** | **Retrieval-Augmented Generation (RAG)** feeds the model the latest official Solana and Anchor docs, so explanations *and code* stay current. | Vector database + embeddings |
| 🗣️ **The Voice** | **ElevenLabs Conversational AI** listens to your questions and answers with low-latency, lifelike speech. | ElevenLabs Conversational AI |
| 🖥️ **The Board** | A browser-based lesson board that turns the tutor's tool calls into live code, diagrams, and terminal output. | React + Monaco/CodeMirror editor + SVG/canvas diagrams |

### Request flow

1. You ask a question out loud.
2. ElevenLabs transcribes it and passes it to the LLM.
3. The relevant sections of the Solana docs are retrieved from the vector database.
4. The LLM plans the lesson. For each step, it **calls a board tool** (write code, draw, annotate) and then **explains that step**.
5. Your browser animates the step on the lesson board while ElevenLabs speaks the explanation.
6. Steps 4 and 5 repeat until the lesson is complete or you interrupt with a question.

---

## 🚀 Getting Started

The steps below show you how to configure your ElevenLabs API keys, load the Solana docs into your vector database, register the board tools, and get the tutor running.

### Prerequisites

- **Node.js** 18+
- An **[ElevenLabs](https://elevenlabs.io)** account with Conversational AI access
- A **vector database**, such as Pinecone, Chroma, Qdrant, or Supabase pgvector
- An **embeddings provider** API key (to index the docs)
- A browser with microphone access 🎤

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/synapticowl.git
cd synapticowl
npm install
```

### 2. Configure your environment

```bash
cp .env.example .env
```

```env
# --- ElevenLabs ---
ELEVENLABS_API_KEY=your_elevenlabs_api_key
NEXT_PUBLIC_ELEVENLABS_AGENT_ID=your_agent_id
ELEVENLABS_VOICE_ID=your_preferred_voice_id

# --- Vector Database ---
VECTOR_DB_URL=your_vector_db_url
VECTOR_DB_API_KEY=your_vector_db_api_key
VECTOR_DB_INDEX=solana-docs

# --- Embeddings ---
EMBEDDINGS_API_KEY=your_embeddings_api_key
```

> ⚠️ **Never commit your `.env` file.** It's already listed in `.gitignore`.

### 3. Load the Solana docs into your vector database

```bash
npm run ingest
```

This script:

1. 📥 **Fetches** the sources listed in `config/sources.json` (official Solana docs, Anchor docs, cookbook guides).
2. ✂️ **Chunks** each page into overlapping sections sized for retrieval, keeping code blocks whole.
3. 🔢 **Embeds** each chunk.
4. 📤 **Upserts** the chunks into `VECTOR_DB_INDEX`, keeping source URLs as metadata.

### 4. Set up the ElevenLabs agent

1. In the ElevenLabs dashboard, create a new **Conversational AI agent**.
2. Paste the contents of [`prompts/persona.md`](prompts/persona.md) into the agent's **system prompt**.
3. Choose a **voice** and copy its ID into `ELEVENLABS_VOICE_ID`.
4. Connect your knowledge base by adding a **server tool / webhook** that points to `/api/retrieve`, or upload the docs to the agent's built-in **Knowledge Base**.
5. **Register the board tools** as **client tools**, using the definitions in [`config/board-tools.json`](config/board-tools.json): `write_code`, `highlight_lines`, `annotate`, `draw_diagram`, `update_diagram`, `run_terminal`, `clear_board`.
6. Copy the **Agent ID** into `NEXT_PUBLIC_ELEVENLABS_AGENT_ID`.

### 5. Run it

```bash
npm run dev
```

Open **http://localhost:3000**, allow microphone access, hit 🎤, and try:

> *"Teach me how to write a simple smart contract on Solana."*

Then watch the board.

---

## 🎭 Customizing the Persona

The tutor's personality *and* its board habits live in **`prompts/persona.md`**.

**🔥 Hype-Man Crypto YouTuber**
```markdown
You are Sol, a high-energy Web3 YouTuber. You explain Solana with enthusiasm
and analogies, but you're always accurate. End lessons with: "So what did we
learn today?"
```

**🧑‍🏫 Strict University Professor**
```markdown
You are Professor Ledger, a rigorous computer science professor. You use precise
terminology, reason from first principles, and ask probing follow-up questions.
```

### Board rules (keep these in any persona)

```markdown
## Teaching on the board
- Never dump a whole file at once. Build code in small steps of 1–5 lines.
- Call the board tool for a step FIRST, then explain that step out loud.
- Highlight or annotate the exact line or token you're talking about.
- Draw a diagram before writing code whenever accounts or data flow are involved.
- After each major step, update the diagram to show what changed on-chain.
- Never read code symbols out loud character by character. Describe what the code does.
- Only write code that matches the retrieved documentation.
```

---

## 📝 Interactive Quizzing

After a lesson, ask:

> *"Quiz me on what we just built."*

The tutor uses the board for quizzes too:

- 🔍 **Spot the line:** *"Which line makes the user pay for the account?"* The tutor highlights your answer and tells you if you're right.
- 🐛 **Find the bug:** It breaks something on purpose, for example by removing `mut`, and asks what will fail.
- 🧩 **Fill the gap:** It blanks out `space = __` and asks you to work out the value.
- 🗺️ **Diagram questions:** *"Where does the count actually live?"*

---

## 📁 Project Structure

```
synapticowl/
├── config/
│   ├── sources.json          # Doc URLs to ingest into the knowledge base
│   └── board-tools.json      # Client tool definitions to register in ElevenLabs
├── prompts/
│   └── persona.md            # 🎭 Persona + board-teaching rules (edit me!)
├── lessons/
│   └── counter-program.json  # Optional pre-scripted lessons for consistent demos
├── scripts/
│   └── ingest.ts             # Fetch → chunk → embed → upsert pipeline
├── src/
│   ├── api/
│   │   └── retrieve.ts       # RAG retrieval endpoint used by the agent
│   ├── components/
│   │   ├── VoiceWidget.tsx   # Mic button + session handling
│   │   └── board/
│   │       ├── LessonBoard.tsx   # Layout: editor + diagram + terminal
│   │       ├── CodeEditor.tsx    # Step-by-step typing, highlights, diffs
│   │       ├── Annotations.tsx   # Callouts and arrows on code
│   │       ├── Diagram.tsx       # Animated account/program/tx diagrams
│   │       ├── Terminal.tsx      # Simulated command output
│   │       └── Timeline.tsx      # Rewind / replay controls
│   └── lib/
│       ├── board.ts          # Board state + lesson timeline
│       ├── boardTools.ts     # Client tools the agent calls
│       ├── elevenlabs.ts     # ElevenLabs Conversational AI client
│       └── vectordb.ts       # Vector database client
├── .env.example
├── package.json
└── README.md
```

---

## 🔄 Keeping the Knowledge Base Fresh

Solana and Anchor change quickly, and outdated syntax is the fastest way to confuse a beginner.

- 🔁 Run `npm run ingest` again whenever the docs update. A weekly cron job or GitHub Action works well.
- 🏷️ Store a `last_updated` timestamp and the Anchor version in each chunk's metadata.
- 🧹 Rebuild the index when major versions ship, so old APIs don't show up on the board.

---

## 🩺 Troubleshooting

| Problem | Likely cause / fix |
|---|---|
| 🎤 Mic button does nothing | Your browser blocked microphone access. Check site permissions. `localhost` or HTTPS is required. |
| 🔇 No audio response | Check `ELEVENLABS_API_KEY` and `NEXT_PUBLIC_ELEVENLABS_AGENT_ID`, and confirm the agent has a voice assigned. |
| 🖥️ Tutor talks but the board stays empty | The board tools aren't registered as **client tools** in the agent settings, or their names don't match `boardTools.ts` exactly. |
| 📄 Whole file appears at once | Add or strengthen the **board rules** in `persona.md` ("build code in small steps of 1–5 lines"). |
| ⏱️ Code appears after the tutor has already explained it | Make sure the prompt says "call the tool FIRST, then explain", and lower the typing delay in `CodeEditor.tsx`. |
| 🤷 Code uses old syntax | The knowledge base is stale or empty. Run `npm run ingest` again. |
| 🐢 Responses feel slow | Use a faster LLM, retrieve fewer chunks, or host the vector DB closer to your users. |

---

## 🗺️ Roadmap

- [ ] ▶️ Run code on **devnet** from the board and show the real transaction
- [ ] ✍️ Let the learner type on the board, with the tutor reviewing their code by voice
- [ ] 🧭 Guided learning paths (Beginner → Anchor Developer)
- [ ] 📼 Export a lesson as a shareable replay or video
- [ ] 📈 Progress tracking across sessions
- [ ] 🌍 Multi-language support

---

## 🤝 Contributing

Contributions are welcome:

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/amazing-idea`
3. Commit your changes: `git commit -m "Add amazing idea"`
4. Push and open a Pull Request

New board blocks, lesson scripts, personas, and doc sources are especially welcome.

---

## 📄 License

This project is licensed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

<p align="center">
  Built with 💜 for the Solana community.<br/>
  <b>Happy building!</b> 🦉🚀
</p>