/**
 * One-time devnet setup after `anchor deploy`:
 *  1. initialize the program config with the tutor attestation key
 *  2. publish every lessons/*.json with its sha256 content hash
 *
 *   npm run seed:lessons
 * Uses ~/.config/solana/id.json (or ADMIN_KEYPAIR) as admin.
 */
import "dotenv/config";
import { createHash } from "crypto";
import { readdirSync, readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { PROGRAM_ID, configPda, lessonPda } from "../src/lib/solana/program";

const DISC = {
  initialize: [175, 175, 109, 31, 13, 152, 155, 237],
  createLesson: [225, 167, 89, 224, 114, 105, 224, 22],
};

const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const borshString = (s: string) => Buffer.concat([u32(Buffer.byteLength(s)), Buffer.from(s)]);

const loadKeypair = (path: string) =>
  Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));

async function main() {
  const conn = new Connection(process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com", "confirmed");
  const admin = loadKeypair(process.env.ADMIN_KEYPAIR ?? join(homedir(), ".config/solana/id.json"));
  const tutor = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(process.env.TUTOR_SIGNER_SECRET_KEY ?? "[]")));
  console.log(`Program ${PROGRAM_ID.toBase58()}\nAdmin   ${admin.publicKey.toBase58()}\nTutor   ${tutor.publicKey.toBase58()}`);

  const sys = { pubkey: SystemProgram.programId, isSigner: false, isWritable: false };
  const adminMeta = { pubkey: admin.publicKey, isSigner: true, isWritable: true };

  if (!(await conn.getAccountInfo(configPda()))) {
    const ix = new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [{ pubkey: configPda(), isSigner: false, isWritable: true }, adminMeta, sys],
      data: Buffer.concat([Buffer.from(DISC.initialize), tutor.publicKey.toBuffer()]),
    });
    const sig = await sendAndConfirmTransaction(conn, new Transaction().add(ix), [admin]);
    console.log(`✅ initialized config: ${sig}`);
  }

  const dir = join(__dirname, "../lessons");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const raw = readFileSync(join(dir, file));
    const lesson = JSON.parse(raw.toString()) as { id: number; title: string; xpReward: number };
    const pda: PublicKey = lessonPda(lesson.id);
    if (await conn.getAccountInfo(pda)) {
      console.log(`↷ lesson ${lesson.id} already published`);
      continue;
    }
    const hash = createHash("sha256").update(raw).digest();
    const ix = new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [{ pubkey: configPda(), isSigner: false, isWritable: true }, { pubkey: pda, isSigner: false, isWritable: true }, adminMeta, sys],
      data: Buffer.concat([Buffer.from(DISC.createLesson), u32(lesson.id), borshString(lesson.title), hash, u32(lesson.xpReward)]),
    });
    const sig = await sendAndConfirmTransaction(conn, new Transaction().add(ix), [admin]);
    console.log(`✅ lesson ${lesson.id} "${lesson.title}" (${hash.toString("hex").slice(0, 12)}…): ${sig}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
