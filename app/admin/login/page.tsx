"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Step = "email" | "verify";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  // Request OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      setError("Invalid email address");
      setLoading(false);
      return;
    }

    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });

      if (err) {
        setError("If that email is registered as an admin, a code is on its way.");
      } else {
        setStep("verify");
        setResendCooldown(60);
        const timer = setInterval(() => {
          setResendCooldown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (code.length !== 6 || !/^\d+$/.test(code)) {
      setError("Enter a valid 6-digit code");
      setLoading(false);
      return;
    }

    try {
      const { error: err } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });

      if (err) {
        setError("Invalid or expired code. Try requesting a new one.");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch (err) {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setLoading(true);

    try {
      await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      setResendCooldown(60);
      const timer = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      setError("Failed to resend code. Try again in a moment.");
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
            Passwordless sign in with email
          </p>

          {step === "email" ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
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
                />
              </div>

              {error && (
                <p className="text-sm text-rosewood-600 bg-rosewood-50 p-3 rounded">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="w-full bg-rosewood-600 hover:bg-rosewood-700 disabled:bg-rosewood-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                {loading ? "Sending..." : "Send Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="text-center mb-6">
                <p className="text-sm text-bark/70">
                  Check your email for a 6-digit code
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setCode("");
                    setError("");
                  }}
                  className="text-xs text-rosewood-600 hover:text-rosewood-700 mt-2"
                >
                  Change email
                </button>
              </div>

              <div>
                <label
                  htmlFor="code"
                  className="block text-sm font-medium text-bark mb-2"
                >
                  Verification Code
                </label>
                <input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  maxLength={6}
                  className="w-full px-4 py-2 text-center text-2xl tracking-widest border border-rosewood-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rosewood-500 font-mono"
                  autoComplete="one-time-code"
                  disabled={loading}
                />
              </div>

              {error && (
                <p className="text-sm text-rosewood-600 bg-rosewood-50 p-3 rounded">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="w-full bg-rosewood-600 hover:bg-rosewood-700 disabled:bg-rosewood-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                {loading ? "Verifying..." : "Verify Code"}
              </button>

              <button
                type="button"
                onClick={handleResend}
                disabled={loading || resendCooldown > 0}
                className="w-full text-sm text-rosewood-600 hover:text-rosewood-700 disabled:text-rosewood-400 py-2 transition-colors"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
