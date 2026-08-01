import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendOwnerOrderNotification } from "@/lib/email";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

interface CheckoutItem {
  id: number;
  quantity: number;
}

interface CheckoutBody {
  items: CheckoutItem[];
  contact: {
    name: string;
    email: string;
    phone: string;
  };
  address: {
    street: string;
    city: string;
    country: string;
  };
  sessionId?: string;
}

export async function POST(request: Request) {
  // Rate limit by IP
  const ip = getClientIp(request);
  const { success } = rateLimit(`checkout:${ip}`, 5, 60 * 1000);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const validated = validateCheckoutBody(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const checkoutBody = validated.data!;
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  const supabase = await createServiceClient();

  try {
    const productIds = checkoutBody.items.map((i) => i.id);
    const { data: products, error: productsError } = await supabase
      .from("perfumes")
      .select("id, name, price, stock_quantity")
      .in("id", productIds);

    if (productsError || !products) {
      console.error("Product fetch error:", productsError);
      return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
    }

    const productMap = new Map(products.map((p: any) => [p.id, p]));
    let totalAmount = 0;
    const orderItems: Array<{
      perfume_id: number;
      product_name: string;
      quantity: number;
      unit_price: number;
    }> = [];

    for (const item of checkoutBody.items) {
      const product = productMap.get(item.id);
      if (!product) {
        return NextResponse.json({ error: `Product ${item.id} not found` }, { status: 400 });
      }

      if (product.stock_quantity < item.quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for ${product.name}` },
          { status: 400 }
        );
      }

      const lineTotal = product.price * item.quantity;
      totalAmount += lineTotal;
      orderItems.push({
        perfume_id: product.id,
        product_name: product.name,
        quantity: item.quantity,
        unit_price: product.price,
      });
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        user_id: user?.id ?? null,
        customer_name: checkoutBody.contact.name,
        customer_email: checkoutBody.contact.email,
        customer_phone: checkoutBody.contact.phone,
        status: "pending",
        total_amount: totalAmount,
        shipping_name: checkoutBody.contact.name,
        shipping_address: checkoutBody.address.street,
        shipping_city: checkoutBody.address.city,
        shipping_country: checkoutBody.address.country,
      })
      .select()
      .single();

    if (orderError || !order) {
      console.error("Order insert error:", orderError);
      return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
    }

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItems.map((item) => ({ ...item, order_id: order.id })));

    if (itemsError) {
      console.error("Order items error:", itemsError);
      return NextResponse.json({ error: "Failed to create order items" }, { status: 500 });
    }

    // Decrement stock (non-critical, log failures)
    for (const item of checkoutBody.items) {
      await supabase.rpc("decrement_stock", {
        product_id: item.id,
        amount: item.quantity,
      }).catch((err) => console.error(`Stock decrement failed for ${item.id}:`, err));
    }

    // Mark abandoned checkout as recovered
    if (checkoutBody.sessionId) {
      await supabase
        .from("abandoned_checkouts")
        .update({ status: "recovered" })
        .eq("session_id", checkoutBody.sessionId)
        .catch((err) => console.error("Failed to mark checkout recovered:", err));
    }

    // Send email notification
    await sendOwnerOrderNotification(order, orderItems);

    // Try Stripe
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (stripeKey) {
      try {
        const Stripe = (await import("stripe")).default;
        const stripe = new Stripe(stripeKey, { apiVersion: "2026-05-27.dahlia" as any });
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

        const session = await stripe.checkout.sessions.create({
          payment_method_types: ["card"],
          mode: "payment",
          line_items: orderItems.map((item) => ({
            price_data: {
              currency: "usd",
              product_data: { name: item.product_name },
              unit_amount: Math.round(item.unit_price * 100),
            },
            quantity: item.quantity,
          })),
          success_url: `${appUrl}/order-confirmation?token=${order.public_token}`,
          cancel_url: `${appUrl}/checkout`,
          metadata: { orderId: String(order.id) },
        });

        await supabase
          .from("orders")
          .update({ stripe_session_id: session.id })
          .eq("id", order.id);

        return NextResponse.json({ url: session.url });
      } catch (err) {
        console.error("Stripe error:", err);
      }
    }

    return NextResponse.json({ token: order.public_token });
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json({ error: "Checkout failed" }, { status: 500 });
  }
}

function validateCheckoutBody(
  body: unknown
): { ok: true; data: CheckoutBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid request body" };
  }

  const b = body as Record<string, unknown>;

  if (!Array.isArray(b.items) || b.items.length === 0 || b.items.length > 50) {
    return { ok: false, error: "Invalid items" };
  }

  for (const item of b.items) {
    if (
      typeof item !== "object" ||
      typeof (item as any).id !== "number" ||
      typeof (item as any).quantity !== "number" ||
      (item as any).quantity < 1 ||
      (item as any).quantity > 100
    ) {
      return { ok: false, error: "Invalid item" };
    }
  }

  if (typeof b.contact !== "object" || !b.contact) {
    return { ok: false, error: "Contact required" };
  }

  const contact = b.contact as Record<string, unknown>;
  if (
    typeof contact.name !== "string" ||
    !contact.name.trim() ||
    contact.name.length > 100
  ) {
    return { ok: false, error: "Invalid name" };
  }

  if (
    typeof contact.email !== "string" ||
    !contact.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  ) {
    return { ok: false, error: "Invalid email" };
  }

  if (
    typeof contact.phone !== "string" ||
    !contact.phone.trim() ||
    contact.phone.length > 20
  ) {
    return { ok: false, error: "Invalid phone" };
  }

  if (typeof b.address !== "object" || !b.address) {
    return { ok: false, error: "Address required" };
  }

  const address = b.address as Record<string, unknown>;
  if (
    typeof address.street !== "string" ||
    !address.street.trim() ||
    address.street.length > 200 ||
    typeof address.city !== "string" ||
    !address.city.trim() ||
    address.city.length > 100 ||
    typeof address.country !== "string" ||
    !address.country.trim() ||
    address.country.length > 100
  ) {
    return { ok: false, error: "Invalid address" };
  }

  return {
    ok: true,
    data: {
      items: b.items as CheckoutItem[],
      contact: {
        name: (contact.name as string).trim(),
        email: (contact.email as string).trim(),
        phone: (contact.phone as string).trim(),
      },
      address: {
        street: (address.street as string).trim(),
        city: (address.city as string).trim(),
        country: (address.country as string).trim(),
      },
      sessionId: typeof b.sessionId === "string" ? b.sessionId : undefined,
    },
  };
}
