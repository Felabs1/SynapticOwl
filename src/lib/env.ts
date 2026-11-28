/** Read a required env var, failing loudly so misconfiguration is obvious. */
export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name} (see .env.example)`);
  return v;
}

/** ElevenLabs server tools send this header; reject anything else. */
export function checkAgentSecret(req: Request): boolean {
  return req.headers.get("x-owl-secret") === env("AGENT_WEBHOOK_SECRET");
}

/**
 * Optional env var: undefined if unset, empty, or still the .env.example placeholder
 * (values starting with "your_"), so a half-filled .env never breaks anything.
 */
export function optionalEnv(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v && !v.startsWith("your_") ? v : undefined;
}
