import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, type PushSubscription } from "web-push";

interface PushRequestBody {
  familyCode: string;
  senderName: string;
  title: string;
  body: string;
  url?: string;
}

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@zgym.app";

  if (!supabaseUrl || !supabaseAnonKey || !publicKey || !privateKey) {
    return NextResponse.json(
      { ok: false, skipped: true, reason: "Push or Supabase env missing" },
      { status: 200 }
    );
  }

  let payload: PushRequestBody;
  try {
    payload = (await req.json()) as PushRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const code = (payload.familyCode || "").trim().toUpperCase();
  const sender = (payload.senderName || "").trim().toLowerCase();
  if (!code) {
    return NextResponse.json({ ok: false, error: "Missing familyCode" }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const { data, error } = await supabase
    .from("meal_submissions")
    .select("id, author_name, notes")
    .eq("family_code", code)
    .eq("slot", "__PUSH_SUB__");

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Failed to fetch subscriptions" },
      { status: 500 }
    );
  }

  const targets = data.filter(
    (row) => String(row.author_name || "").trim().toLowerCase() !== sender
  );

  let sentCount = 0;
  const expiredIds: string[] = [];

  await Promise.all(
    targets.map(async (row) => {
      if (!row.notes) return;
      try {
        const subscription = JSON.parse(row.notes) as PushSubscription;
        await sendNotification(
          subscription,
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url || "/",
          }),
          {
            vapidDetails: {
              subject,
              publicKey,
              privateKey,
            },
          }
        );
        sentCount++;
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(row.id);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await supabase.from("meal_submissions").delete().in("id", expiredIds);
  }

  return NextResponse.json({ ok: true, sent: sentCount, cleaned: expiredIds.length });
}
