"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";

export default function NavTabs() {
  const pathname = usePathname();

  const navItems = [
    { name: "Dashboard", href: "/admin" },
    { name: "Inventory", href: "/admin/products" },
    { name: "Orders", href: "/admin/orders" },
    { name: "Leads", href: "/admin/leads" },
  ];

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin" || pathname === "/admin/";
    return pathname.startsWith(href);
  };

  return (
    <nav className="border-b border-gray-700 bg-gray-800 sticky top-20 z-30">
      <div className="max-w-7xl mx-auto px-4 flex gap-8 overflow-x-auto">
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`px-4 py-4 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
              isActive(item.href)
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            {item.name}
          </Link>
        ))}
      </div>
    </nav>
  );
}
