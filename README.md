# SynapticOwl 🦉🎙️

> **Your personal, on-demand Web3 lecturer.** Ask about Solana out loud and get a spoken answer, the way your favorite tech YouTuber would explain it.

![Status](https://img.shields.io/badge/status-beta-orange)
![Voice](https://img.shields.io/badge/voice-ElevenLabs-black)
![Chain](https://img.shields.io/badge/chain-Solana-9945FF)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 📖 Table of Contents

- [What is this?](#-what-is-this)
- [Features](#-features)
- [How it works under the hood](#-how-it-works-under-the-hood)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Clone and install](#1-clone-and-install)
  - [2. Configure your environment](#2-configure-your-environment)
  - [3. Load the Solana docs into your vector database](#3-load-the-solana-docs-into-your-vector-database)
  - [4. Set up the ElevenLabs voice agent](#4-set-up-the-elevenlabs-voice-agent)
  - [5. Run it](#5-run-it)
- [Customizing the Persona](#-customizing-the-persona)
- [Interactive Quizzing](#-interactive-quizzing)
- [Project Structure](#-project-structure)
- [Keeping the Knowledge Base Fresh](#-keeping-the-knowledge-base-fresh)
- [Troubleshooting](#-troubleshooting)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🤔 What is this?

You don't have to dig through dense documentation or scrub through a 40-minute YouTube video to find one answer. **Just ask SynapticOwl.**

SynapticOwl is a **voice-first AI teacher**. You speak and it answers out loud. It doesn't read text back like a robot. It uses **ElevenLabs** to sound like a real person explaining things over a cup of coffee.

It can help whether you're:

- 🧠 trying to understand **Proof of History**,
- 🔑 working out how **accounts, PDAs, and rent** fit together, or
- 🦀 writing your **first Rust smart contract** (program) with Anchor.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🎙️ **Voice-First Learning** | Hit the mic and ask a question. No typing required. |
| 📚 **Up-to-Date Knowledge** | Answers come from the official Solana docs, so you learn current standards and not outdated patterns. |
| 🎭 **Customizable Persona** | Choose a strict university professor or a hype-man crypto YouTuber by editing the system prompt. |
| 📝 **Interactive Quizzing** | Ask the tutor to quiz you after a lesson to check that the concepts stuck. |
| ⚡ **Low Latency** | Natural back-and-forth conversation, with interruptions supported. |

---

## 🛠️ How it works under the hood

SynapticOwl combines three pieces:

| Layer | Role | Tech |
|---|---|---|
| 🧠 **The Brain** | A large language model acts as the teacher. A custom persona prompt keeps its answers engaging, simple, and easy to follow. | Any LLM supported by ElevenLabs Conversational AI |
| 📖 **The Textbook** | **Retrieval-Augmented Generation (RAG)** feeds the model the latest official Solana docs and tutorials, so it doesn't give outdated or made-up advice. | Vector database + embeddings |
| 🗣️ **The Voice** | **ElevenLabs Conversational AI** listens to your questions and answers with low-latency, lifelike speech. | ElevenLabs Conversational AI |

### Request flow

```
 ┌──────────┐   🎤 speech    ┌──────────────────────────┐
 │   You    │ ─────────────▶ │  ElevenLabs Conv. AI     │
 │ (browser)│ ◀───────────── │  (speech-to-text / TTS)  │
 └──────────┘   🔊 audio     └────────────┬─────────────┘
                                          │ transcript
                                          ▼
                             ┌──────────────────────────┐
                             │   LLM + Persona Prompt   │
                             │      ("The Brain")       │
                             └────────────┬─────────────┘
                                          │ retrieve relevant chunks
                                          ▼
                             ┌──────────────────────────┐
                             │  Vector DB (Solana docs) │
                             │     ("The Textbook")     │
                             └──────────────────────────┘
```

1. You ask a question out loud.
2. ElevenLabs transcribes it and passes it to the LLM.
3. The relevant sections of the Solana docs are retrieved from the vector database.
4. The LLM writes an answer **grounded in those docs**, in the persona's teaching style.
5. ElevenLabs speaks the answer back to you.

---

## 🚀 Getting Started

The steps below show you how to configure your ElevenLabs API keys, load the Solana docs into your vector database, and get the voice agent running. It takes a few minutes.

### Prerequisites

- **Node.js** 18+ (or **Python** 3.10+, depending on your stack)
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

Copy the example env file and fill in your keys:

```bash
cp .env.example .env
```

```env
# --- ElevenLabs ---
ELEVENLABS_API_KEY=your_elevenlabs_api_key
ELEVENLABS_AGENT_ID=your_agent_id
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

The ingestion script fetches the official Solana documentation and tutorials, splits them into chunks, creates embeddings, and uploads them to your vector database.

```bash
npm run ingest
```

What it does:

1. 📥 **Fetches** the sources listed in `config/sources.json` (official Solana docs, Anchor docs, cookbook guides).
2. ✂️ **Chunks** each page into overlapping sections sized for retrieval.
3. 🔢 **Embeds** each chunk.
4. 📤 **Upserts** the chunks into `VECTOR_DB_INDEX`, keeping source URLs as metadata so the tutor can cite where an answer came from.

To add more sources, edit `config/sources.json` and run the script again.

### 4. Set up the ElevenLabs voice agent

1. In the ElevenLabs dashboard, create a new **Conversational AI agent**.
2. Paste the contents of [`prompts/persona.md`](prompts/persona.md) into the agent's **system prompt**.
3. Choose a **voice** that fits your persona and copy its ID into `ELEVENLABS_VOICE_ID`.
4. Connect your knowledge base. Either:
   - **Option A:** add a **tool / webhook** that points to this project's `/api/retrieve` endpoint, so the agent queries your vector DB on every question, **or**
   - **Option B:** upload the docs directly to the agent's built-in **Knowledge Base** if you don't need your own vector DB.
5. Copy the **Agent ID** into `ELEVENLABS_AGENT_ID`.

### 5. Run it

```bash
npm run dev
```

Open **http://localhost:3000**, allow microphone access, hit the 🎤 button, and try:

> *"Hey, can you explain Proof of History like I'm five?"*

---

## 🎭 Customizing the Persona

The tutor's personality lives in **`prompts/persona.md`**. Change the prompt and you change the teacher.

**🧑‍🏫 Strict University Professor**
```markdown
You are Professor Ledger, a rigorous computer science professor specializing in
distributed systems. You explain Solana concepts with precise terminology,
reference first principles, and expect the student to keep up. Ask probing
follow-up questions to check understanding.
```

**🔥 Hype-Man Crypto YouTuber**
```markdown
You are Sol, a high-energy Web3 YouTuber. You explain Solana with enthusiasm,
analogies, and pop-culture references. Keep it fun and fast, but always
accurate. End explanations with a quick recap: "So what did we learn today?"
```

**🧘 Calm Mentor**
```markdown
You are a patient senior engineer pairing with a junior dev. Speak slowly and
clearly, break problems into small steps, and reassure the learner that
confusion is a normal part of learning.
```

### Persona tips

- 🗣️ **Write for the ear, not the eye.** Ask for short sentences and no markdown, bullet points, or long code blocks read aloud.
- 📏 **Keep answers bite-sized.** For example: *"Keep answers under 30 seconds unless the student asks for more depth."*
- 📚 **Enforce grounding.** For example: *"Only answer using the retrieved documentation. If you don't know, say so."*
- 🔁 **Encourage interaction.** Have the tutor check in with lines like *"Want me to go deeper on that?"*

---

## 📝 Interactive Quizzing

After a lesson, just ask:

> *"Quiz me on what we just covered."*

The tutor will:

1. Ask **one question at a time** about the topic you just discussed.
2. Wait for your spoken answer.
3. Tell you whether you were right, **explain why**, and fill in any gaps.
4. Give you a short score and recommend what to review next.

You can also ask for specific formats:

- *"Give me 5 rapid-fire questions on accounts and PDAs."*
- *"Quiz me on Anchor, and make it hard."*
- *"Give me a scenario question about transaction fees."*

---

## 📁 Project Structure

```
synapticowl/
├── config/
│   └── sources.json        # Doc URLs to ingest into the knowledge base
├── prompts/
│   └── persona.md          # 🎭 The tutor's system prompt (edit me!)
├── scripts/
│   └── ingest.ts           # Fetch → chunk → embed → upsert pipeline
├── src/
│   ├── api/
│   │   └── retrieve.ts     # RAG retrieval endpoint used by the voice agent
│   ├── components/
│   │   └── VoiceWidget.tsx # Mic button + conversation UI
│   └── lib/
│       ├── elevenlabs.ts   # ElevenLabs Conversational AI client
│       └── vectordb.ts     # Vector database client
├── .env.example
├── package.json
└── README.md
```

---

## 🔄 Keeping the Knowledge Base Fresh

Solana changes quickly. To keep the tutor current:

- 🔁 Run `npm run ingest` again whenever the docs update. A weekly cron job or GitHub Action works well.
- 🏷️ Store a `last_updated` timestamp in each chunk's metadata so you can find stale content.
- 🧹 Clear and rebuild the index when major versions ship, so outdated APIs don't linger.

---

## 🩺 Troubleshooting

| Problem | Likely cause / fix |
|---|---|
| 🎤 Mic button does nothing | Your browser blocked microphone access. Check site permissions. `localhost` or HTTPS is required. |
| 🔇 No audio response | Check `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID`, and confirm the agent has a voice assigned. |
| 🤷 Tutor gives vague or wrong answers | The knowledge base may be empty or stale. Run `npm run ingest` again and check that the retrieval tool is connected to the agent. |
| 🐢 Responses feel slow | Use a faster LLM in the agent settings, reduce the number of retrieved chunks, or host the vector DB closer to your users. |
| 📢 Tutor reads out code symbols | Tell the persona prompt to describe code in words and offer to show snippets on screen instead of reading them out. |

---

## 🗺️ Roadmap

- [ ] 💻 On-screen code snippets alongside voice explanations
- [ ] 📈 Learning progress tracking across sessions
- [ ] 🧭 Guided learning paths (Beginner → Anchor Developer)
- [ ] 🌍 Multi-language support
- [ ] 🔗 Wallet-connected exercises on devnet

---

## 🤝 Contributing

Contributions are welcome:

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/amazing-idea`
3. Commit your changes: `git commit -m "Add amazing idea"`
4. Push and open a Pull Request

New personas, doc sources, and quiz formats are especially welcome.

---

## 📄 License

This project is licensed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

<p align="center">
  Built with 💜 for the Solana community.<br/>
  <b>Happy building!</b> 🚀
</p>
