"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatPrice, formatDate } from "@/lib/utils";
import type { Order } from "@/lib/types";

const orderStatusBadges: Record<string, string> = {
  pending: "bg-yellow-900/40 text-yellow-400",
  processing: "bg-blue-900/40 text-blue-400",
  shipped: "bg-purple-900/40 text-purple-400",
  delivered: "bg-green-900/40 text-green-400",
  cancelled: "bg-red-900/40 text-red-400",
};

export default function OrdersPage() {
  const supabase = createClient();
  const sb = supabase as any;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadOrders() {
      try {
        const ordersRes = await sb.from("orders").select("*").order("created_at", { ascending: false });
        setOrders(ordersRes.data ?? []);
      } catch (err) {
        console.error("Failed to fetch orders:", err);
      } finally {
        setLoading(false);
      }
    }
    loadOrders();
  }, []);

  const updateOrderStatus = async (orderId: number, newStatus: string) => {
    try {
      await sb.from("orders").update({ status: newStatus }).eq("id", orderId);
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
    } catch (err) {
      console.error("Failed to update order status:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-gray-600 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-white">Orders</h2>
        <p className="text-sm text-gray-300">View and manage customer orders.</p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-8 text-center text-gray-400">
          No orders yet.
        </div>
      ) : (
        <div className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-800 text-gray-300 text-xs uppercase tracking-wider border-b border-gray-700">
              <tr>
                {["Order ID", "Date", "Customer", "Amount", "Status", "Action"].map(h => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {orders.map(order => (
                <tr key={order.id} className="hover:bg-gray-700/50 transition-colors">
                  <td className="px-4 py-3 font-semibold text-white">#{order.id}</td>
                  <td className="px-4 py-3 text-gray-300">{formatDate(order.created_at)}</td>
                  <td className="px-4 py-3">
                    <div className="text-white font-medium">{order.customer_name || (order.user_id ? "Account" : "Guest")}</div>
                    {order.customer_email && <div className="text-xs text-gray-400">{order.customer_email}</div>}
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-200">{formatPrice(order.total_amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${orderStatusBadges[order.status] ?? "bg-gray-700 text-gray-300"}`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={order.status}
                      onChange={e => updateOrderStatus(order.id, e.target.value)}
                      className="text-xs border border-gray-600 rounded-lg px-2 py-1 bg-gray-700 text-gray-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      aria-label={`Update status for order #${order.id}`}
                    >
                      {["pending", "processing", "shipped", "delivered", "cancelled"].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
