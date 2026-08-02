"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Reveal } from "@/components/reveal";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        throw new Error("Subscription failed");
      }

      setStatus("success");
      setMessage("Thanks for subscribing! Check your email for special offers.");
      setEmail("");
      setTimeout(() => setStatus("idle"), 5000);
    } catch (err) {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
      setTimeout(() => setStatus("idle"), 5000);
    }
  };

  return (
    <Reveal>
      <div className="bg-gradient-to-br from-rosewood-900 to-bark rounded-3xl p-12 text-center text-white">
        <Mail className="w-12 h-12 mx-auto mb-6 text-rosewood-300" />
        <h2 className="font-serif text-4xl font-bold mb-4">Stay In Touch</h2>
        <p className="text-white/70 mb-8 max-w-xl mx-auto">
          Subscribe to our newsletter for exclusive fragrance releases, styling tips,
          and special offers delivered to your inbox.
        </p>
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === "loading"}
            className="flex-1 px-6 py-3 rounded-full text-bark placeholder:text-bark/40 focus:outline-none focus:ring-2 focus:ring-rosewood-400 disabled:opacity-50"
            required
          />
          <button
            type="submit"
            disabled={status === "loading"}
            className="bg-rosewood-600 hover:bg-rosewood-700 disabled:bg-rosewood-500 text-white px-8 py-3 rounded-full font-semibold transition-colors whitespace-nowrap disabled:cursor-not-allowed"
          >
            {status === "loading" ? "Subscribing..." : "Subscribe"}
          </button>
        </form>
        {message && (
          <p
            className={`text-xs mt-4 ${
              status === "success" ? "text-rosewood-200" : "text-rosewood-400"
            }`}
          >
            {message}
          </p>
        )}
        {status === "idle" && (
          <p className="text-white/50 text-xs mt-4">
            We respect your privacy. Unsubscribe at any time.
          </p>
        )}
      </div>
    </Reveal>
  );
}
