import { NextResponse } from "next/server";
import { getSignedUrl } from "@/lib/elevenlabs";

export async function GET() {
  try {
    return NextResponse.json({ signedUrl: await getSignedUrl() });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
