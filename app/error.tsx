"use client";

import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <h1 className="font-serif text-3xl font-bold text-bark mb-2">Something went wrong</h1>
        <p className="text-bark/70 mb-8">We encountered an error while processing your request.</p>
        <div className="flex gap-3">
          <button
            onClick={reset}
            className="flex-1 bg-rosewood-600 hover:bg-rosewood-700 text-white px-6 py-2 rounded-full font-semibold transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="flex-1 border border-bark/20 text-bark px-6 py-2 rounded-full font-semibold hover:bg-rosewood-50 transition-colors"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
