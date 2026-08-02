"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const checkAdminStatus = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const sb = supabase as any;
        const { data: profile } = await sb.from("profiles").select("role").eq("id", user.id).single();
        if (profile?.role === "admin") {
          router.push("/admin");
        }
      }
    };
    checkAdminStatus();
  }, [router, supabase]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) {
        setError(err.message);
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-lg p-8 border border-rosewood-100">
          <h1 className="font-serif text-2xl font-bold text-bark text-center mb-2">
            Admin Access
          </h1>
          <p className="text-bark/60 text-center text-sm mb-8">
            Sign in to your admin account
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-bark mb-2"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@rosewoodscents.com"
                className="w-full px-4 py-2 border border-rosewood-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rosewood-500"
                autoComplete="email"
                disabled={loading}
                required
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-bark mb-2"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2 border border-rosewood-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rosewood-500"
                autoComplete="current-password"
                disabled={loading}
                required
              />
            </div>

            {error && (
              <p className="text-sm text-rosewood-600 bg-rosewood-50 p-3 rounded">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !email || !password}
              className="w-full bg-rosewood-600 hover:bg-rosewood-700 disabled:bg-rosewood-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
