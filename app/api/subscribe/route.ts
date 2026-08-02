import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

interface SubscribeBody {
  email: string;
}

export async function POST(request: Request) {
  // Rate limit
  const ip = getClientIp(request);
  const { success } = rateLimit(`subscribe:${ip}`, 3, 60 * 1000);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;

  // Validate email
  if (typeof b.email !== "string" || !b.email.trim()) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  const email = b.email.trim().toLowerCase();
  if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  try {
    const supabase = await createServiceClient();

    // Store in abandoned_checkouts table with subscriber status
    const { error } = await supabase.from("abandoned_checkouts").insert({
      session_id: `sub_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      customer_email: email,
      cart: [],
      cart_total: 0,
      status: "subscriber",
    });

    if (error) {
      console.error("Subscribe error:", error);
      return NextResponse.json({ error: "Failed to subscribe" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Subscribe error:", err);
    return NextResponse.json({ error: "Subscription failed" }, { status: 500 });
  }
}
