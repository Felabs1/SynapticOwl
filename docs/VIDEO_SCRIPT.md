# SynapticOwl: demo video script (target 2:25, hard limit 3:00)

Voiceover = AI narrator (ElevenLabs). Picture = real screen recordings of https://synaptic-owl.vercel.app.
Record each shot as its own clip (1440×900 or 1920×1080, browser full screen, no bookmarks bar).
Speak to the tutor with headphones on so its voice doesn't echo into the mic.

| # | Time | Voiceover | Record this |
|---|---|---|---|
| 1 | 0:00–0:12 | Learning Solana usually means forty-minute videos and docs that were outdated last month. What if you could just… ask? | Landing page. Slowly move the mouse to the mic, don't click yet. |
| 2 | 0:12–0:22 | This is SynapticOwl. A voice tutor that builds the lesson on screen, while it talks. | Click the mic (or type) and ask: **"What is Solana?"** Keep recording. |
| 3 | 0:22–0:45 | Every answer gets its own visuals. Watch: Bitcoin adds a block every ten minutes, Solana every few hundred milliseconds, and the board shows it, right as the tutor says it. Captions follow every word. | The answer playing: comparison scene stacking blocks, captions with yellow keywords, scene changes. ~20s. |
| 4 | 0:45–1:05 | Ask it to build, and it writes real Anchor code line by line, draws how the accounts connect, and runs the build. | Ask **"Teach me how to write a simple smart contract."** Show code typing in, diagram, terminal. |
| 5 | 1:05–1:25 | No mic? Type instead. Owl answers out loud either way. And it's not limited to a script: ask about anything Solana. | Type a question in the box, e.g. **"How does staking work?"** Show the answer drawing. |
| 6 | 1:25–1:45 | Behind the scenes, Owl grounds every answer in the official docs. They're scraped with Firecrawl into a Supabase vector database, and when a topic is new, Firecrawl reads the live docs on the spot. | Optional: Supabase table `doc_chunks`, or a quick slide of the architecture. Otherwise keep the staking answer on screen. |
| 7 | 1:45–2:10 | Then the fun part. Owl quizzes you. Pass, and the AI co-signs a credential that's minted on Solana: your score, XP and streak, verifiable on-chain. | Say **"Quiz me so I can earn my credential."** Answer, then click **Claim credential**, approve in the wallet, show XP update. |
| 8 | 2:10–2:18 | Here it is on Solana Explorer: our Anchor program, live on devnet. | Explorer page of the transaction or the program `7gNY71Vudz9hXFzxd4KT6w1X7JpvcFKaY9z583QLV8Gx`. |
| 9 | 2:18–2:25 | SynapticOwl. Ask anything. Watch it click. | Landing page again, or the takeaway card. Fade out. |

## Built with
ElevenLabs Agents (voice) · OpenRouter (the brain: Gemini 2.5 Flash) · Firecrawl + Supabase pgvector (docs) · Anchor program on Solana devnet · Next.js

## Recording tips
- Do one full run-through first, then record each shot separately: easier to fix one shot than redo everything.
- Clear the board between shots (refresh the page).
- Close other tabs and notifications (Do Not Disturb).
- If the tutor rambles, that's fine: we cut the clip to the voiceover length.
