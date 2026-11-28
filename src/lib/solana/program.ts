import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";

/**
 * Minimal hand-written client for the synaptic_owl program (anchor/programs/synaptic_owl).
 * It doesn't need the IDL, so the app builds before `anchor build` has ever run.
 * Once the IDL exists (npm run anchor:build), you can switch to `new Program(idl, provider)`.
 *
 * Discriminators = sha256("global:<ix>")[0..8] / sha256("account:<Name>")[0..8].
 */

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID ?? "7gNY71Vudz9hXFzxd4KT6w1X7JpvcFKaY9z583QLV8Gx"
);

const IX = {
  registerLearner: [147, 99, 123, 170, 166, 180, 61, 196],
  recordCompletion: [209, 113, 91, 75, 66, 137, 244, 157],
};
const ACCOUNT = {
  learner: [108, 72, 244, 83, 114, 151, 208, 225],
};

const enc = new TextEncoder();
const u32le = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n, true);
  return b;
};

// --- PDAs -------------------------------------------------------------------

const pda = (...seeds: Uint8Array[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];

export const configPda = () => pda(enc.encode("config"));
export const lessonPda = (lessonId: number) => pda(enc.encode("lesson"), u32le(lessonId));
export const learnerPda = (wallet: PublicKey) => pda(enc.encode("learner"), wallet.toBytes());
export const completionPda = (wallet: PublicKey, lessonId: number) =>
  pda(enc.encode("completion"), wallet.toBytes(), u32le(lessonId));

// --- Instructions -------------------------------------------------------------

export function registerLearnerIx(wallet: PublicKey): TransactionInstruction {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: learnerPda(wallet), isSigner: false, isWritable: true },
      { pubkey: wallet, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(IX.registerLearner),
  });
}

export function recordCompletionIx(args: {
  wallet: PublicKey;
  tutor: PublicKey;
  lessonId: number;
  score: number;
  transcriptHash: Uint8Array; // 32 bytes
}): TransactionInstruction {
  const { wallet, tutor, lessonId, score, transcriptHash } = args;
  if (transcriptHash.length !== 32) throw new Error("transcriptHash must be 32 bytes");
  const data = Buffer.concat([
    Buffer.from(IX.recordCompletion),
    Buffer.from(u32le(lessonId)),
    Buffer.from([score]),
    Buffer.from(transcriptHash),
  ]);
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: configPda(), isSigner: false, isWritable: false },
      { pubkey: lessonPda(lessonId), isSigner: false, isWritable: true },
      { pubkey: learnerPda(wallet), isSigner: false, isWritable: true },
      { pubkey: completionPda(wallet, lessonId), isSigner: false, isWritable: true },
      { pubkey: wallet, isSigner: true, isWritable: true },
      { pubkey: tutor, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data,
  });
}

// --- Account decoding ---------------------------------------------------------

export interface LearnerAccount {
  authority: PublicKey;
  xp: bigint;
  lessonsCompleted: number;
  currentStreak: number;
  lastActiveDay: bigint;
}

export function decodeLearner(data: Uint8Array): LearnerAccount {
  if (!ACCOUNT.learner.every((b, i) => data[i] === b)) throw new Error("Not a Learner account");
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8;
  const authority = new PublicKey(data.slice(o, (o += 32)));
  const xp = v.getBigUint64(o, true); o += 8;
  const lessonsCompleted = v.getUint32(o, true); o += 4;
  const currentStreak = v.getUint16(o, true); o += 2;
  const lastActiveDay = v.getBigInt64(o, true);
  return { authority, xp, lessonsCompleted, currentStreak, lastActiveDay };
}
