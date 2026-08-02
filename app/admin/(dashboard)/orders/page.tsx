"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatPrice, formatDate } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { ChevronDown, ChevronUp, Mail, Phone } from "lucide-react";

const orderStatusBadges: Record<string, string> = {
  pending: "bg-yellow-900/40 text-yellow-400",
  processing: "bg-blue-900/40 text-blue-400",
  shipped: "bg-purple-900/40 text-purple-400",
  delivered: "bg-green-900/40 text-green-400",
  cancelled: "bg-red-900/40 text-red-400",
};

interface OrderItem {
  id: number;
  order_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
}

export default function OrdersPage() {
  const supabase = createClient();
  const sb = supabase as any;
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderItems, setOrderItems] = useState<Record<number, OrderItem[]>>({});
  const [expandedOrders, setExpandedOrders] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadOrders() {
      try {
        const ordersRes = await sb.from("orders").select("*").order("created_at", { ascending: false });
        const loadedOrders = ordersRes.data ?? [];
        setOrders(loadedOrders);

        // Fetch order items for all orders
        if (loadedOrders.length > 0) {
          const orderIds = loadedOrders.map((o: any) => o.id);
          const itemsRes = await sb.from("order_items").select("*").in("order_id", orderIds);
          const items = itemsRes.data ?? [];
          const itemsByOrderId: Record<number, OrderItem[]> = {};
          items.forEach((item: OrderItem) => {
            if (!itemsByOrderId[item.order_id]) {
              itemsByOrderId[item.order_id] = [];
            }
            itemsByOrderId[item.order_id].push(item);
          });
          setOrderItems(itemsByOrderId);
        }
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

  const confirmOrder = async (orderId: number) => {
    try {
      const res = await fetch("/api/admin/orders/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });

      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "processing" } : o));
      } else {
        console.error("Failed to confirm order");
      }
    } catch (err) {
      console.error("Confirm order error:", err);
    }
  };

  const toggleExpandOrder = (orderId: number) => {
    const newExpanded = new Set(expandedOrders);
    if (newExpanded.has(orderId)) {
      newExpanded.delete(orderId);
    } else {
      newExpanded.add(orderId);
    }
    setExpandedOrders(newExpanded);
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
                {["", "Order ID", "Date", "Customer", "Amount", "Status", "Action"].map(h => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {orders.map(order => {
                const isExpanded = expandedOrders.has(order.id);
                const items = orderItems[order.id] ?? [];
                return (
                  <>
                    <tr key={order.id} className="hover:bg-gray-700/50 transition-colors">
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => toggleExpandOrder(order.id)}
                          className="text-gray-400 hover:text-gray-200"
                          aria-label={isExpanded ? "Collapse" : "Expand"}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        <Link href={`/admin/orders/${order.id}`} className="text-cyan-400 hover:text-cyan-300 transition-colors">
                          #{order.id}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-gray-300">{formatDate(order.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="text-white font-medium">{order.customer_name || (order.user_id ? "Account" : "Guest")}</div>
                        {order.customer_email && (
                          <a
                            href={`mailto:${order.customer_email}`}
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-cyan-400 mt-1"
                          >
                            <Mail className="w-3 h-3" />
                            {order.customer_email}
                          </a>
                        )}
                        {order.customer_phone && (
                          <a
                            href={`tel:${order.customer_phone}`}
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-cyan-400 mt-0.5"
                          >
                            <Phone className="w-3 h-3" />
                            {order.customer_phone}
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-200">{formatPrice(order.total_amount)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${orderStatusBadges[order.status] ?? "bg-gray-700 text-gray-300"}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {order.status === "pending" ? (
                          <button
                            onClick={() => confirmOrder(order.id)}
                            className="text-xs bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg px-3 py-1 font-semibold transition-colors"
                          >
                            Confirm Order
                          </button>
                        ) : (
                          <select
                            value={order.status}
                            onChange={e => updateOrderStatus(order.id, e.target.value)}
                            className="text-xs border border-gray-600 rounded-lg px-2 py-1 bg-gray-700 text-gray-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                            aria-label={`Update status for order #${order.id}`}
                          >
                            {["processing", "shipped", "delivered", "cancelled"].map(s => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-gray-700/20">
                        <td colSpan={7} className="px-4 py-4">
                          <div>
                            <h4 className="text-sm font-semibold text-gray-200 mb-3">Order Items</h4>
                            {items.length === 0 ? (
                              <p className="text-xs text-gray-400">No items found</p>
                            ) : (
                              <div className="space-y-2">
                                {items.map(item => (
                                  <div key={item.id} className="flex justify-between items-center text-xs text-gray-300 bg-gray-800/40 p-3 rounded">
                                    <div className="flex-1">
                                      <p className="font-medium">{item.product_name}</p>
                                      <p className="text-gray-500">Qty: {item.quantity}</p>
                                    </div>
                                    <div className="text-right">
                                      <p className="font-semibold text-gray-200">{formatPrice(item.unit_price)}</p>
                                      <p className="text-gray-500">Subtotal: {formatPrice(item.unit_price * item.quantity)}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
