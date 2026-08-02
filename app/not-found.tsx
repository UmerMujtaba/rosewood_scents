import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <h1 className="font-serif text-5xl font-bold text-bark mb-2">404</h1>
        <p className="text-lg text-bark/70 mb-2">Page not found</p>
        <p className="text-bark/50 mb-8">The page you're looking for doesn't exist or has been moved.</p>
        <Link
          href="/"
          className="inline-block bg-rosewood-600 hover:bg-rosewood-700 text-white px-8 py-2.5 rounded-full font-semibold transition-colors"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
