import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import Link from "next/link";
import NavTabs from "./nav-tabs";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();

  if (!user) {
    redirect("/admin/login");
  }

  // Ensure we're accessing the correct path (route groups are internal)
  // If somehow reached, the layout serves /admin/* directly

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col">
      <header className="bg-gray-800 border-b border-gray-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-6 flex items-center justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold">Admin Portal</h1>
            <p className="text-gray-400 text-sm mt-1">Logged in as {user.email}</p>
          </div>
          <Link
            href="/"
            className="text-gray-400 hover:text-white transition-colors text-sm px-4 py-2 hover:bg-gray-700 rounded-lg"
          >
            ← Back to Store
          </Link>
        </div>
      </header>
      <NavTabs />
      <main className="flex-1 max-w-7xl mx-auto px-4 py-8 w-full">
        {children}
      </main>
    </div>
  );
}
