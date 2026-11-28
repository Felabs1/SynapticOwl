# Local setup (team)

Everyone runs SynapticOwl on their own machine with **their own ElevenLabs key and their own agent**.
The agent is created from files in this repo (`prompts/persona.md`, `config/board-tools.json`),
so everyone's tutor behaves the same.

## 1. Prerequisites

- **Node.js 20+** (`node --version`) and **git**
- An **ElevenLabs** account with the hackathon credits claimed (Discord link on the dev3pack prizes page)

## 2. Get the code

```bash
git clone https://github.com/TeresiaMkarie/SynapticOwl.git
cd SynapticOwl
git switch main
npm ci
```

Use `npm ci`, not `npm install`: it installs exactly what's in the lockfile.

## 3. Your ElevenLabs key

1. elevenlabs.io → your profile (bottom left) → **API Keys** → **Create API Key**.
   Give it access to **Conversational AI / Agents** and **Text to Speech**. Copy it (it's shown once).
2. Create your env file and paste the key in:

   ```bash
   cp .env.example .env
   ```

   In `.env`: `ELEVENLABS_API_KEY=sk_...` (no quotes, no spaces).

**Never commit `.env`, paste the key in chat, or show it in a screenshot.** `.env` is gitignored.

## 4. Create your agent

```bash
npm run setup:agent
```

It creates your agent and saves `NEXT_PUBLIC_ELEVENLABS_AGENT_ID=agent_...` into your `.env` for you.
Placeholder values from the template (`your_...`) are ignored, so you only need the API key filled in.

Re-run `npm run setup:agent` whenever `prompts/persona.md` or `config/board-tools.json` changes
(after a `git pull`, for example). It updates your agent in place.

## 5. Run it

```bash
npm run dev
```

Open http://localhost:3000. The pill at the bottom of the landing page should say **LIVE VOICE TUTOR**
(it says DEMO MODE if the agent ID is missing; restart `npm run dev` after editing `.env`).

Try both:
- **Talk:** tap the mic → "Teach me how to write a simple smart contract on Solana."
- **Type** (no mic needed): ask "How do PDAs work?" in the box. Owl answers out loud.

Other pages: http://localhost:3000/debug fires board tools by hand. `npm test` runs the tests.

## Troubleshooting

| Problem | Fix |
|---|---|
| Landing says DEMO MODE | `NEXT_PUBLIC_ELEVENLABS_AGENT_ID` missing from `.env`, or dev server not restarted |
| `npm run setup:agent` fails | Read the error: usually a wrong key or missing key permissions |
| Tutor talks but the board stays empty | Re-run `npm run setup:agent`, then check the browser console for `[board] rejected tool call` |
| Visual lessons use a robotic voice | Your key lacks **Text to Speech** permission (it fell back to the browser voice) |
| `npm test`: "Cannot find native binding" | `rm -rf node_modules package-lock.json && npm install` (see CLAUDE.md) and tell the team |
| Mic does nothing | Allow the microphone for localhost in browser site settings, or just type |

## How we work

- Branch from `main`: `git switch main && git pull && git switch -c feat/<thing>`
- Open pull requests into `main`. Don't push straight to `main`.
- Stay in your own folders (see your task) so we don't overwrite each other.
