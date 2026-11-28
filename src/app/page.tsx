"use client";

import dynamic from "next/dynamic";

// The app uses the mic, wallet and window APIs throughout, so it renders client-side only.
const OwlApp = dynamic(() => import("@/components/owl/OwlApp").then((m) => m.OwlApp), { ssr: false });

export default function Home() {
  return <OwlApp />;
}
