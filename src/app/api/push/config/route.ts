import { NextResponse } from "next/server";

export async function GET() {
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    process.env.VAPID_PUBLIC_KEY ||
    null;
  const privateKey = process.env.VAPID_PRIVATE_KEY || null;

  return NextResponse.json({
    configured: Boolean(publicKey && privateKey),
    publicKey,
  });
}
