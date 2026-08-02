import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendCustomerOrderConfirmed } from "@/lib/email";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  if (typeof b.orderId !== "number") {
    return NextResponse.json({ error: "Invalid orderId" }, { status: 400 });
  }

  const supabase = await createServiceClient();

  try {
    // Fetch the order
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", b.orderId)
      .single();

    if (fetchError || !order) {
      console.error("Order fetch error:", fetchError);
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Update status to processing
    const { error: updateError } = await supabase
      .from("orders")
      .update({ status: "processing" })
      .eq("id", b.orderId);

    if (updateError) {
      console.error("Order update error:", updateError);
      return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
    }

    // Send customer confirmation email (non-blocking)
    sendCustomerOrderConfirmed(order).catch(err =>
      console.error("Background: customer confirmed-email failed:", err)
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Confirm order error:", err);
    return NextResponse.json({ error: "Confirm failed" }, { status: 500 });
  }
}
