"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatPrice, formatDate } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { TrendingUp, Package, ShoppingCart, AlertCircle } from "lucide-react";

interface Stats {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  pendingOrders: number;
}

export default function DashboardPage() {
  const supabase = createClient();
  const sb = supabase as any;
  const [stats, setStats] = useState<Stats>({ totalRevenue: 0, totalOrders: 0, totalProducts: 0, pendingOrders: 0 });
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const ordersRes = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(5);
        const allOrders = (ordersRes.data ?? []) as Order[];
        setRecentOrders(allOrders);

        const ordersFullRes = await sb.from("orders").select("*");
        const allOrdersData = (ordersFullRes.data ?? []) as Order[];

        const productsRes = await sb.from("perfumes").select("id");
        const allProducts = (productsRes.data ?? []) as any[];

        const revenue = allOrdersData.filter(o => o.status !== 'cancelled' && o.status !== 'pending').reduce((s, o) => s + o.total_amount, 0);
        const pending = allOrdersData.filter(o => o.status === "pending").length;

        setStats({
          totalRevenue: revenue,
          totalOrders: allOrdersData.length,
          totalProducts: allProducts.length,
          pendingOrders: pending,
        });
      } catch (err) {
        console.error("Failed to load dashboard:", err);
        setError("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-gray-600 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    );
  }

  const statCards = [
    { label: "Total Revenue", value: formatPrice(stats.totalRevenue), icon: TrendingUp, color: "text-green-400" },
    { label: "Total Orders", value: stats.totalOrders, icon: ShoppingCart, color: "text-cyan-400" },
    { label: "Products", value: stats.totalProducts, icon: Package, color: "text-purple-400" },
    { label: "Pending Orders", value: stats.pendingOrders, icon: AlertCircle, color: "text-yellow-400" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-serif text-3xl font-bold text-white">Welcome to Admin</h2>
        <p className="text-gray-300 mt-2">Monitor orders, manage inventory, and track leads from this dashboard.</p>
      </div>

      {error && (
        <div className="bg-red-900/30 border border-red-900/50 rounded-lg p-4">
          <p className="text-red-300">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map(card => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-gray-800 border border-gray-700 rounded-lg p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-gray-400 text-sm">{card.label}</p>
                  <p className="text-white text-2xl font-bold mt-2">{card.value}</p>
                </div>
                <Icon className={`w-8 h-8 ${card.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-4">
        <div>
          <h3 className="font-serif text-xl font-bold text-white">Recent Orders</h3>
          <p className="text-gray-400 text-sm mt-1">Latest 5 orders from your store</p>
        </div>

        {recentOrders.length === 0 ? (
          <div className="bg-gray-800 border border-gray-700 rounded-lg p-8 text-center text-gray-400">
            No orders yet.
          </div>
        ) : (
          <div className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-800 text-gray-300 text-xs uppercase tracking-wider border-b border-gray-700">
                <tr>
                  <th className="px-4 py-3 text-left">Order ID</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Amount</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {recentOrders.map(order => {
                  const statusColors: Record<string, string> = {
                    pending: "bg-yellow-900/40 text-yellow-400",
                    processing: "bg-blue-900/40 text-blue-400",
                    shipped: "bg-purple-900/40 text-purple-400",
                    delivered: "bg-green-900/40 text-green-400",
                    cancelled: "bg-red-900/40 text-red-400",
                  };
                  return (
                    <tr key={order.id} className="hover:bg-gray-700/50 transition-colors">
                      <td className="px-4 py-3 font-semibold text-white">#{order.id}</td>
                      <td className="px-4 py-3 text-gray-300">
                        <div>{order.customer_name || (order.user_id ? "Account" : "Guest")}</div>
                        {order.customer_email && <div className="text-xs text-gray-500">{order.customer_email}</div>}
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-200">{formatPrice(order.total_amount)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${statusColors[order.status] ?? "bg-gray-700 text-gray-300"}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-sm">{formatDate(order.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
