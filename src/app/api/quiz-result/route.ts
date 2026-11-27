import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { PublicKey } from "@solana/web3.js";
import { checkAgentSecret } from "@/lib/env";
import { supabase } from "@/lib/vectordb";

/**
 * Server tool `submit_quiz_result`. The agent calls this after grading a quiz.
 * Results are stored server-side so a learner can't make up their own score:
 * /api/attest only co-signs what the agent reported here.
 */
export async function POST(req: Request) {
  if (!checkAgentSecret(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { wallet, lessonId, score, summary } = (await req.json()) as {
    wallet?: string;
    lessonId?: number;
    score?: number;
    summary?: string;
  };

  try {
    new PublicKey(wallet ?? "");
  } catch {
    return NextResponse.json({ error: "wallet is missing or invalid" }, { status: 400 });
  }
  if (typeof lessonId !== "number" || typeof score !== "number" || score < 0 || score > 100) {
    return NextResponse.json({ error: "lessonId and score (0-100) are required" }, { status: 400 });
  }

  // TODO: hash the real conversation transcript (fetch it from the ElevenLabs
  // conversations API by conversation id) instead of the summary.
  const transcriptHash = createHash("sha256")
    .update(`${wallet}:${lessonId}:${score}:${summary ?? ""}`)
    .digest("hex");

  const { error } = await supabase().from("quiz_results").insert({
    wallet,
    lesson_id: lessonId,
    score: Math.round(score),
    summary,
    transcript_hash: transcriptHash,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const passed = score >= 70;
  return NextResponse.json({
    recorded: true,
    passed,
    message: passed
      ? "Passed. The learner can now click Claim credential to mint their on-chain completion."
      : "Not passed yet. Encourage the learner to review and try again.",
  });
}
