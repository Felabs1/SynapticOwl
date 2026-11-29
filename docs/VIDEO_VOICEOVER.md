# Demo video: voiceover script (matches `video-out/synapticowl-demo-cut.mp4`, ~2:03)

Generate **each line as its own clip** in ElevenLabs (Text to Speech), same voice for all, and
download them as `vo1.mp3` … `vo6.mp3` into `video-raw/vo/`. Each clip gets placed at its start
time and the tutor's own audio is lowered underneath it, so separate clips keep the timing exact.

The gaps are on purpose: that's where the tutor itself talks (its quiz questions, "Not quite…",
"I'd say you scored about 85"). Letting judges hear the real product is stronger than narrating over it.

| Clip | Starts at | Max length | On screen | Voiceover text |
|---|---|---|---|---|
| vo1 | 0:00 | 6 s | Question asked, board loading | Learning Solana usually means hour-long videos and docs that age fast. What if you could just ask? |
| vo2 | 0:07 | 6 s | Bitcoin vs Solana scene appears | Meet SynapticOwl: an AI voice tutor that builds the lesson on screen while it talks. |
| vo3 | 0:14 | 9 s | Fee counter, validator flow, takeaway | Answers come from the official Solana docs, read live with Firecrawl. And every visual lands the moment it's said. |
| vo4 | 0:24 | 2 s | Quiz starts | Then, it quizzes you. |
| *(tutor)* | 0:26–1:20 | | Quiz: block time ("Not quite…"), fees ("That's right") | *no voiceover: let the tutor be heard* |
| *(tutor)* | 1:20–1:49 | | Takeaway question → "I'd say you scored about 85" → "You can now claim your credential" | *no voiceover* |
| vo5 | 1:50 | 8 s | Still frame, 100 XP 🔥1 in the header | Pass, and the tutor co-signs your result. Our Anchor program mints it on Solana. That's the XP up top, straight from the chain. |
| vo6 | 1:59 | 4 s | Landing page | SynapticOwl. Ask anything. Watch it click. |

## Delivery notes for the voice
- Warm, confident, unhurried. Think product launch, not advert.
- Small pause before "What if you could just ask?" and before "Then, it quizzes you."
- If a clip comes out longer than its max length, regenerate with a slightly higher speed or trim a word;
  only vo3 and vo5 are close to the limit.

## Settings tip (ElevenLabs Text to Speech)
- Model: Multilingual v2 (most natural) · Stability ~45% · Similarity ~75% · Style ~20%.
