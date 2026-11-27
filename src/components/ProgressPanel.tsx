"use client";

import { useCallback, useEffect, useState } from "react";
import { Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { decodeLearner, learnerPda, type LearnerAccount } from "@/lib/solana/program";

/** Shows on-chain XP / streak and lets the learner claim an AI-attested completion credential. */
export function ProgressPanel({ lessonId = 1 }: { lessonId?: number }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const [learner, setLearner] = useState<LearnerAccount | null>(null);
  const [status, setStatus] = useState("");

  const refresh = useCallback(async () => {
    if (!publicKey) return setLearner(null);
    const info = await connection.getAccountInfo(learnerPda(publicKey));
    setLearner(info ? decodeLearner(info.data) : null);
  }, [connection, publicKey]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const claim = async () => {
    if (!publicKey) return;
    try {
      setStatus("Asking the tutor to co-sign…");
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: publicKey.toBase58(), lessonId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const tx = Transaction.from(Buffer.from(json.transaction, "base64"));
      setStatus("Approve in your wallet…");
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, "confirmed");
      setStatus(`✅ Credential minted: ${sig.slice(0, 8)}…`);
      refresh();
    } catch (e) {
      setStatus(`❌ ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <div className="progress">
      <WalletMultiButton />
      {publicKey && (
        <>
          <span>⭐ {learner ? learner.xp.toString() : 0} XP</span>
          <span>🔥 {learner?.currentStreak ?? 0} day streak</span>
          <span>📚 {learner?.lessonsCompleted ?? 0} lessons</span>
          <button onClick={claim}>🎓 Claim credential</button>
        </>
      )}
      {status && <span className="muted">{status}</span>}
    </div>
  );
}
