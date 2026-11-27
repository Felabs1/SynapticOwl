import { NextResponse } from "next/server";
import { PublicKey, Transaction } from "@solana/web3.js";
import { supabase } from "@/lib/vectordb";
import { connection, tutorSigner } from "@/lib/solana/tutorSigner";
import { learnerPda, recordCompletionIx, registerLearnerIx } from "@/lib/solana/program";

/**
 * Called by the browser when the learner clicks "Claim credential".
 * Looks up the best passing quiz result the AGENT reported for this wallet + lesson,
 * builds record_completion, co-signs it as the tutor, and returns it for the
 * learner's wallet to sign and send (the learner pays the rent).
 */
export async function POST(req: Request) {
  const { wallet, lessonId } = (await req.json()) as { wallet?: string; lessonId?: number };

  let learner: PublicKey;
  try {
    learner = new PublicKey(wallet ?? "");
  } catch {
    return NextResponse.json({ error: "invalid wallet" }, { status: 400 });
  }
  if (typeof lessonId !== "number") return NextResponse.json({ error: "lessonId is required" }, { status: 400 });

  const { data: result, error } = await supabase()
    .from("quiz_results")
    .select("id, score, transcript_hash")
    .eq("wallet", learner.toBase58())
    .eq("lesson_id", lessonId)
    .eq("claimed", false)
    .gte("score", 70)
    .order("score", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!result) return NextResponse.json({ error: "No passing quiz result to claim yet" }, { status: 404 });

  const tutor = tutorSigner();
  const conn = connection();
  const tx = new Transaction();

  // First-time learners get registered in the same transaction.
  if (!(await conn.getAccountInfo(learnerPda(learner)))) tx.add(registerLearnerIx(learner));

  tx.add(
    recordCompletionIx({
      wallet: learner,
      tutor: tutor.publicKey,
      lessonId,
      score: result.score,
      transcriptHash: Buffer.from(result.transcript_hash, "hex"),
    })
  );
  tx.feePayer = learner;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  tx.partialSign(tutor);

  // TODO: mark `claimed = true` once the tx is confirmed (e.g. a /api/attest/confirm call
  // with the signature, or a Helius webhook on LessonCompleted events). The on-chain
  // completion PDA already prevents double-claims either way.

  return NextResponse.json({
    transaction: tx.serialize({ requireAllSignatures: false }).toString("base64"),
    score: result.score,
  });
}
