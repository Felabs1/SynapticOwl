import { NextResponse } from "next/server";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { optionalEnv } from "@/lib/env";

/**
 * Text → speech in the tutor's ElevenLabs voice. Used to narrate the visual lessons,
 * the scripted demo, and the agent's replies in type-to-Owl (text-only) mode.
 * Keeps ELEVENLABS_API_KEY server-side; the browser only gets audio back.
 */

const MAX_CHARS = 1200;
// ElevenLabs premade voice used when ELEVENLABS_VOICE_ID isn't set.
const DEFAULT_VOICE = "21m00Tcm4TlvDq8ikWAM";

export async function POST(req: Request) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Voice not configured" }, { status: 503 });

  // Only this app's own pages may spend voice credits.
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { text, voiceId, hq } = (await req.json().catch(() => ({}))) as { text?: string; voiceId?: string; hq?: boolean };
  // Persona voice from the app (ElevenLabs voice ids are 20 alphanumerics); else the default.
  const voice = voiceId && /^[A-Za-z0-9]{20}$/.test(voiceId) ? voiceId : (optionalEnv("ELEVENLABS_VOICE_ID") ?? DEFAULT_VOICE);
  if (!text?.trim()) return NextResponse.json({ error: "text is required" }, { status: 400 });

  try {
    const client = new ElevenLabsClient({ apiKey });
    const audio = await client.textToSpeech.convert(voice, {
      text: text.slice(0, MAX_CHARS),
      // Flash: lowest latency. Multilingual v2 ("hq"): keeps a cloned voice's accent and
      // character much better, about a second slower; used for personas that ask for it.
      modelId: hq ? "eleven_multilingual_v2" : "eleven_flash_v2_5",
      // Cloned voices sound flat with default settings: more expressive delivery.
      ...(hq ? { voiceSettings: { stability: 0.35, similarityBoost: 0.85, style: 0.45, useSpeakerBoost: true } } : {}),
      outputFormat: "mp3_44100_128",
    });
    return new Response(audio, {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=3600" },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
