"use client";
import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/utils";
import { Mail, Phone } from "lucide-react";

interface AbandonedCheckout {
  id: string;
  session_id: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  cart: any;
  cart_total: number;
  status: "open" | "contacted" | "recovered" | "dismissed";
  created_at: string;
  updated_at: string;
}

const statusBadges: Record<string, string> = {
  open: "bg-yellow-900/40 text-yellow-400",
  contacted: "bg-blue-900/40 text-blue-400",
  recovered: "bg-green-900/40 text-green-400",
  dismissed: "bg-gray-900/40 text-gray-400",
};

export default function LeadsPage() {
  const [leads, setLeads] = useState<AbandonedCheckout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadLeads() {
      try {
        const res = await fetch("/api/admin/leads");
        if (!res.ok) {
          throw new Error("Failed to fetch leads");
        }
        const result = await res.json();
        setLeads(result.data ?? []);
      } catch (err) {
        console.error("Failed to load leads:", err);
        setError("Failed to load leads. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    loadLeads();
  }, []);

  const updateLeadStatus = async (id: string, newStatus: string) => {
    try {
      const res = await fetch("/api/admin/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: newStatus }),
      });

      if (!res.ok) {
        throw new Error("Failed to update lead");
      }

      setLeads(prev =>
        prev.map(l =>
          l.id === id ? { ...l, status: newStatus as any, updated_at: new Date().toISOString() } : l
        )
      );
    } catch (err) {
      console.error("Failed to update lead:", err);
    }
  };

  const getAgeInHours = (createdAt: string) => {
    const created = new Date(createdAt).getTime();
    const now = new Date().getTime();
    const hours = Math.round((now - created) / (1000 * 60 * 60));
    if (hours < 1) return "< 1 hour";
    if (hours === 1) return "1 hour";
    if (hours < 24) return `${hours} hours`;
    const days = Math.round(hours / 24);
    return days === 1 ? "1 day" : `${days} days`;
  };

  const getItemCount = (cart: any) => {
    if (!Array.isArray(cart)) return 0;
    return cart.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-gray-600 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-gray-800 border border-red-900/50 rounded-lg p-6">
        <p className="text-red-400">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-white">Abandoned Checkouts</h2>
        <p className="text-sm text-gray-300">Customers who started checkout but didn't complete.</p>
      </div>

      {leads.length === 0 ? (
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-8 text-center text-gray-400">
          No abandoned checkouts. Great job!
        </div>
      ) : (
        <div className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-800 text-gray-300 text-xs uppercase tracking-wider border-b border-gray-700">
              <tr>
                {["Name", "Email", "Phone", "Items", "Cart Total", "Age", "Status", "Action"].map(h => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {leads.map(lead => (
                <tr key={lead.id} className="hover:bg-gray-700/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-white">{lead.customer_name || "—"}</td>
                  <td className="px-4 py-3">
                    {lead.customer_email ? (
                      <a
                        href={`mailto:${lead.customer_email}`}
                        className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                        title={`Email ${lead.customer_email}`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {lead.customer_email}
                      </a>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {lead.customer_phone ? (
                      <a
                        href={`tel:${lead.customer_phone}`}
                        className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                        title={`Call ${lead.customer_phone}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {lead.customer_phone}
                      </a>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-300">{getItemCount(lead.cart)}</td>
                  <td className="px-4 py-3 font-semibold text-gray-200">{formatPrice(lead.cart_total)}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{getAgeInHours(lead.created_at)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${statusBadges[lead.status] ?? "bg-gray-700 text-gray-300"}`}>
                      {lead.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={lead.status}
                      onChange={e => updateLeadStatus(lead.id, e.target.value)}
                      className="text-xs border border-gray-600 rounded-lg px-2 py-1 bg-gray-700 text-gray-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      aria-label={`Update status for ${lead.customer_name || "lead"}`}
                    >
                      {["open", "contacted", "recovered", "dismissed"].map(s => (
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
