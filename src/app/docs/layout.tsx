'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";

function isActive(pathname: string, href: string) {
  if (href === "/docs") return pathname === "/docs";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const nav = [
    { href: "/docs", label: "Overview" },
    { href: "/docs/get-started", label: "Get Started" },
    { href: "/docs/auth", label: "Authentication" },
    { href: "/docs/provision-keys", label: "Provision Keys" },
    { href: "/docs/verify-email", label: "Endpoint" },
    { href: "/docs/rate-limits", label: "Rate Limits" },
    { href: "/docs/errors", label: "Errors" },
    { href: "/docs/data-model", label: "Data Model" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-10">
      <div className="grid grid-cols-[260px_1fr] gap-10">
        <aside className="sticky top-6 self-start">
          <div className="space-y-5 border-r border-black/10 pr-6">
            <header className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">Docs</h1>
              <p className="text-sm text-zinc-700">
                Everything you need to deploy and use the Email Verification API.
              </p>
            </header>

            <nav className="flex flex-col">
              {nav.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={[
                      "px-3 py-2 text-sm rounded-lg transition-colors",
                      "hover:bg-black/5",
                      active
                        ? "bg-black/5 font-semibold text-zinc-900"
                        : "text-zinc-700",
                    ].join(" ")}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>

        <section className="space-y-6">{children}</section>
      </div>
    </div>
  );
}

