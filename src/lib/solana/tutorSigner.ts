import "server-only";
import { Connection, Keypair } from "@solana/web3.js";
import { env } from "../env";

/** The backend's attestation key. Co-signs record_completion after the AI grades a quiz. */
export function tutorSigner(): Keypair {
  const secret = JSON.parse(env("TUTOR_SIGNER_SECRET_KEY")) as number[];
  if (secret.length !== 64) throw new Error("TUTOR_SIGNER_SECRET_KEY must be a 64-byte JSON array");
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

export function connection(): Connection {
  return new Connection(process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com", "confirmed");
}
