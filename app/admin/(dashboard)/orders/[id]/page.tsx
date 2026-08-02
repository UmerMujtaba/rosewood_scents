"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice, formatDate, statusColors } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { ChevronLeft, Mail, Phone } from "lucide-react";

interface OrderItem {
  id: number;
  order_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
}

const orderStatusBadges: Record<string, string> = {
  pending: "bg-yellow-900/40 text-yellow-400",
  processing: "bg-blue-900/40 text-blue-400",
  shipped: "bg-purple-900/40 text-purple-400",
  delivered: "bg-green-900/40 text-green-400",
  cancelled: "bg-red-900/40 text-red-400",
};

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const sb = supabase as any;

  const orderId = params.id ? parseInt(params.id as string) : null;
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    async function loadOrder() {
      if (!orderId) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      try {
        const orderRes = await sb.from("orders").select("*").eq("id", orderId).single();
        if (!orderRes.data) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        setOrder(orderRes.data);

        const itemsRes = await sb.from("order_items").select("*").eq("order_id", orderId);
        setItems(itemsRes.data ?? []);
      } catch (err) {
        console.error("Failed to load order:", err);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    }

    loadOrder();
  }, [orderId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-gray-600 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="space-y-6">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1 text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Back to Orders
        </button>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-8 text-center text-gray-400">
          Order not found.
        </div>
      </div>
    );
  }

  const itemsTotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);

  return (
    <div className="space-y-6">
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-1 text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
      >
        <ChevronLeft className="w-4 h-4" /> Back to Orders
      </button>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h1 className="font-serif text-3xl font-bold text-white">Order #{order.id}</h1>
          <span className={`text-sm px-3 py-1 rounded-full font-semibold capitalize ${orderStatusBadges[order.status] ?? "bg-gray-700 text-gray-300"}`}>
            {order.status}
          </span>
        </div>
        <p className="text-sm text-gray-400">Placed {formatDate(order.created_at)}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Info */}
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
          <h2 className="font-semibold text-white mb-4">Customer</h2>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider">Name</p>
              <p className="text-white font-medium">{order.customer_name || "Guest"}</p>
            </div>
            {order.customer_email && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider">Email</p>
                <a
                  href={`mailto:${order.customer_email}`}
                  className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  {order.customer_email}
                </a>
              </div>
            )}
            {order.customer_phone && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider">Phone</p>
                <a
                  href={`tel:${order.customer_phone}`}
                  className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  {order.customer_phone}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Delivery Address */}
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
          <h2 className="font-semibold text-white mb-4">Delivery Address</h2>
          <div className="space-y-3">
            {order.shipping_name && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider">Name</p>
                <p className="text-white">{order.shipping_name}</p>
              </div>
            )}
            {order.shipping_address && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider">Street</p>
                <p className="text-white">{order.shipping_address}</p>
              </div>
            )}
            {(order.shipping_city || order.shipping_country) && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider">City / Country</p>
                <p className="text-white">
                  {order.shipping_city && `${order.shipping_city}`}
                  {order.shipping_city && order.shipping_country && ", "}
                  {order.shipping_country}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Order Items */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
        <h2 className="font-semibold text-white mb-4">Order Items</h2>
        {items.length === 0 ? (
          <p className="text-gray-400">No items found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-700">
                <tr className="text-gray-400 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3 font-semibold">Product</th>
                  <th className="text-right px-4 py-3 font-semibold">Qty</th>
                  <th className="text-right px-4 py-3 font-semibold">Unit Price</th>
                  <th className="text-right px-4 py-3 font-semibold">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {items.map(item => (
                  <tr key={item.id} className="text-gray-200">
                    <td className="px-4 py-3">{item.product_name}</td>
                    <td className="text-right px-4 py-3">{item.quantity}</td>
                    <td className="text-right px-4 py-3">{formatPrice(item.unit_price)}</td>
                    <td className="text-right px-4 py-3 font-semibold">{formatPrice(item.unit_price * item.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-gray-700">
          <div className="flex justify-end items-center gap-2">
            <span className="text-gray-400">Total:</span>
            <span className="text-2xl font-bold text-white">{formatPrice(order.total_amount)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
