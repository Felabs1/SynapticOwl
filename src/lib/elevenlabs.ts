import { env } from "./env";

/**
 * Get a short-lived signed URL so the browser can start a private agent session
 * without ever seeing ELEVENLABS_API_KEY.
 */
export async function getSignedUrl(): Promise<string> {
  const agentId = env("NEXT_PUBLIC_ELEVENLABS_AGENT_ID");
  const res = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
    { headers: { "xi-api-key": env("ELEVENLABS_API_KEY") } }
  );
  if (!res.ok) throw new Error(`ElevenLabs signed URL failed: ${res.status}`);
  const json = (await res.json()) as { signed_url: string };
  return json.signed_url;
}
