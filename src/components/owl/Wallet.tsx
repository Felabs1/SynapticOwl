"use client";

import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import { Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { completionPda, decodeLearner, learnerPda, type LearnerAccount } from "@/lib/solana/program";

const explorer = (path: string) => `https://explorer.solana.com/${path}?cluster=devnet`;
import { Icon } from "./icons";

/** On-chain learner progress, shared by the header chip and the credential card. */
const useLearnerStore = create<{ learner: LearnerAccount | null; version: number; bump: () => void }>((set) => ({
  learner: null,
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

function useLearner() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { learner, version, bump } = useLearnerStore();

  useEffect(() => {
    let cancelled = false;
    if (!publicKey) return useLearnerStore.setState({ learner: null });
    connection
      .getAccountInfo(learnerPda(publicKey))
      .then((info) => !cancelled && useLearnerStore.setState({ learner: info ? decodeLearner(info.data) : null }))
      .catch(() => !cancelled && useLearnerStore.setState({ learner: null }));
    return () => {
      cancelled = true;
    };
  }, [connection, publicKey, version]);

  return { learner, refresh: bump };
}

/** Header: wallet button plus XP / streak once connected. */
export function WalletChip() {
  const { publicKey } = useWallet();
  const { learner } = useLearner();
  return (
    <div className="wallet-chip">
      {publicKey && (
        <span className="xp-pill" title="On-chain progress (devnet)">
          <Icon name="spark" size={13} /> {learner ? learner.xp.toString() : 0} XP
          <span className="xp-divider" />🔥 {learner?.currentStreak ?? 0}
        </span>
      )}
      <WalletMultiButton />
    </div>
  );
}

/** Sidebar: claim the AI-attested completion credential for a lesson. */
export function CredentialCard({ lessonId = 1 }: { lessonId?: number }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { learner, refresh } = useLearner();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  /** The on-chain credential for this lesson, if this wallet already has it. */
  const [credential, setCredential] = useState<string | null>(null);

  // One credential per lesson: check the chain so we never offer a claim that would fail.
  useEffect(() => {
    let cancelled = false;
    setCredential(null);
    if (!publicKey) return;
    const pda = completionPda(publicKey, lessonId);
    connection
      .getAccountInfo(pda)
      .then((info) => !cancelled && setCredential(info ? pda.toBase58() : null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [connection, publicKey, lessonId, learner]);

  const claim = useCallback(async () => {
    if (!publicKey) return;
    setBusy(true);
    try {
      setStatus("Asking Owl to co-sign…");
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: publicKey.toBase58(), lessonId }),
      });
      const json = await res.json();
      if (json.alreadyClaimed) {
        setCredential(json.credential);
        setStatus("");
        return;
      }
      if (!res.ok) throw new Error(json.error ?? "Claim failed");
      const tx = Transaction.from(Buffer.from(json.transaction, "base64"));
      setStatus("Approve in your wallet…");
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, "confirmed");
      setCredential(completionPda(publicKey, lessonId).toBase58());
      setStatus(`Minted! ${sig.slice(0, 8)}…`);
      refresh();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [connection, lessonId, publicKey, refresh, sendTransaction]);

  return (
    <div className="credential-card">
      <div className="credential-top">
        <span className="concept-icon">
          <Icon name="check" size={16} />
        </span>
        <span>
          <strong>On-chain credential</strong>
          <span>
            {learner
              ? `${learner.lessonsCompleted} lesson${learner.lessonsCompleted === 1 ? "" : "s"} completed on devnet`
              : "Pass Owl’s voice quiz, then claim proof you learned it."}
          </span>
        </span>
      </div>
      {publicKey && credential ? (
        <a className="credential-button credential-claimed" href={explorer(`address/${credential}`)} target="_blank" rel="noreferrer">
          <Icon name="check" size={13} /> Claimed · View on Explorer <Icon name="external" size={12} />
        </a>
      ) : publicKey ? (
        <button className="credential-button" onClick={claim} disabled={busy}>
          {busy ? "Claiming…" : "Claim credential"} <Icon name="arrow" size={13} />
        </button>
      ) : (
        <span className="credential-hint">Connect a wallet (top right) to claim.</span>
      )}
      {status && <p className="credential-status">{status}</p>}
    </div>
  );
}
