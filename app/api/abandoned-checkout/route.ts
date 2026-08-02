import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

interface AbandonedCheckoutBody {
  sessionId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  cart: Array<{ perfume_id: number; name: string; quantity: number; unit_price: number }>;
  cartTotal: number;
}

export async function POST(request: Request) {
  // Rate limit
  const ip = getClientIp(request);
  const { success } = rateLimit(`abandoned:${ip}`, 10, 60 * 1000);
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

  if (typeof b.sessionId !== "string" || !b.sessionId.trim()) {
    return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
  }

  if (!Array.isArray(b.cart) || b.cart.length === 0) {
    return NextResponse.json({ error: "Empty cart" }, { status: 400 });
  }

  if (typeof b.cartTotal !== "number" || b.cartTotal <= 0) {
    return NextResponse.json({ error: "Invalid cart total" }, { status: 400 });
  }

  // Re-compute cart total from DB prices to prevent client manipulation
  const supabase = await createServiceClient();
  try {
    const productIds = b.cart.map((item: any) => item.perfume_id);
    const { data: products } = await supabase
      .from("perfumes")
      .select("id, price")
      .in("id", productIds);

    if (!products) {
      return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
    }

    const productMap = new Map(products.map((p: any) => [p.id, p]));
    let computedTotal = 0;

    for (const item of b.cart) {
      const product = productMap.get(item.perfume_id);
      if (product) {
        computedTotal += product.price * item.quantity;
      }
    }

    // Upsert abandoned checkout
    const { error } = await supabase.from("abandoned_checkouts").upsert(
      {
        session_id: (b.sessionId as string).trim(),
        customer_name: typeof b.customerName === "string" ? b.customerName.trim() : null,
        customer_email: typeof b.customerEmail === "string" ? b.customerEmail.trim() : null,
        customer_phone: typeof b.customerPhone === "string" ? b.customerPhone.trim() : null,
        cart: b.cart,
        cart_total: computedTotal,
        status: "open",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "session_id" }
    );

    if (error) {
      console.error("Upsert abandoned checkout error:", error);
      return NextResponse.json({ error: "Failed to save checkout" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Abandoned checkout error:", err);
    return NextResponse.json({ error: "Checkout capture failed" }, { status: 500 });
  }
}
