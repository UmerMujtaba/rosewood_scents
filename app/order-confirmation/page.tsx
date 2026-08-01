import { Suspense } from "react";
import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import { formatPrice, formatDate } from "@/lib/utils";
import type { Order } from "@/lib/types";

async function OrderContent({ token }: { token: string }) {
  const supabase = await createServiceClient();

  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("public_token", token)
    .single();

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-bark mb-2">Order Not Found</h1>
          <p className="text-bark/60 mb-6">We couldn't find this order.</p>
          <Link href="/shop" className="btn-primary">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  // Fetch order items
  const { data: items } = await supabase
    .from("order_items")
    .select("*")
    .eq("order_id", order.id);

  const orderData = order as Order;

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="bg-white rounded-2xl shadow-lg p-8 border border-rosewood-100">
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">✓</div>
            <h1 className="font-serif text-3xl font-bold text-bark mb-2">
              Order Confirmed
            </h1>
            <p className="text-bark/60">
              Thank you for your order. We'll be in touch shortly to confirm details.
            </p>
          </div>

          <div className="bg-rosewood-50 rounded-lg p-6 mb-8">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-bark/60">Order Number</p>
                <p className="font-semibold text-bark">#{orderData.id}</p>
              </div>
              <div>
                <p className="text-sm text-bark/60">Date</p>
                <p className="font-semibold text-bark">
                  {formatDate(orderData.created_at!)}
                </p>
              </div>
              {orderData.customer_email && (
                <div>
                  <p className="text-sm text-bark/60">Email</p>
                  <p className="font-semibold text-bark text-sm break-all">
                    {orderData.customer_email}
                  </p>
                </div>
              )}
              {orderData.customer_phone && (
                <div>
                  <p className="text-sm text-bark/60">Phone</p>
                  <p className="font-semibold text-bark">{orderData.customer_phone}</p>
                </div>
              )}
            </div>
          </div>

          {items && items.length > 0 && (
            <div className="mb-8">
              <h2 className="font-semibold text-bark mb-4">Order Items</h2>
              <div className="space-y-3">
                {items.map((item: any) => (
                  <div key={item.id} className="flex justify-between border-b border-rosewood-100 pb-3">
                    <div>
                      <p className="font-medium text-bark">{item.product_name}</p>
                      <p className="text-sm text-bark/60">Qty: {item.quantity}</p>
                    </div>
                    <p className="font-semibold text-bark">
                      {formatPrice(item.unit_price * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex justify-between mt-6 pt-4 border-t-2 border-rosewood-200">
                <p className="font-semibold text-bark text-lg">Total</p>
                <p className="font-bold text-rosewood-600 text-lg">
                  {formatPrice(orderData.total_amount!)}
                </p>
              </div>
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8">
            <p className="text-sm text-blue-900">
              <strong>Next Steps:</strong> We'll review your order and contact you at the provided
              email and phone number to confirm details and arrange payment if needed.
            </p>
          </div>

          <div className="space-y-3">
            <Link href="/shop" className="btn-primary block text-center">
              Continue Shopping
            </Link>
            <Link href="/" className="btn-secondary block text-center">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <OrderContentWrapper searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderContentWrapper({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-bark mb-2">Missing Order Token</h1>
          <Link href="/shop" className="btn-primary">
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  return <OrderContent token={token} />;
}
