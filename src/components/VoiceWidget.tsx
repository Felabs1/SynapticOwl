"use client";

import { useCallback } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useWallet } from "@solana/wallet-adapter-react";
import { boardTools } from "@/lib/boardTools";

/** Mic button + ElevenLabs agent session. Board tools are registered as client tools. */
export function VoiceWidget() {
  return (
    <ConversationProvider clientTools={boardTools} onError={(e) => console.error("ElevenLabs error", e)}>
      <Mic />
    </ConversationProvider>
  );
}

function Mic() {
  const { publicKey } = useWallet();
  const conversation = useConversation();
  const live = conversation.status === "connected";

  const start = useCallback(async () => {
    await navigator.mediaDevices.getUserMedia({ audio: true });
    const res = await fetch("/api/signed-url");
    const { signedUrl, error } = await res.json();
    if (!signedUrl) throw new Error(error ?? "Could not get a signed URL");
    conversation.startSession({
      signedUrl,
      // Lets the agent pass the learner's wallet to submit_quiz_result.
      dynamicVariables: { wallet: publicKey?.toBase58() ?? "" },
    });
  }, [conversation, publicKey]);

  return (
    <div className="voice">
      <button className={`mic${live ? " live" : ""}`} onClick={live ? () => conversation.endSession() : start}>
        {live ? "■ Stop" : "🎤 Ask Owl"}
      </button>
      <span className="muted">
        {live ? (conversation.isSpeaking ? "Owl is talking…" : "Listening…") : "Try: “Teach me how to write a simple smart contract on Solana.”"}
      </span>
    </div>
  );
}
