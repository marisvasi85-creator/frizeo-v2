"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  { href: "/marketing-ai", label: "Marketing AI" },
  { href: "/faq", label: "FAQ" },
  { href: "/frizerii", label: "Frizerii" },
  { href: "/pricing", label: "Prețuri" },
  { href: "/contact", label: "Contact" },
];

export default function MarketingMobileNav() {
  const pathname = usePathname();
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (detailsRef.current) detailsRef.current.open = false;
  }, [pathname]);

  return (
    <details ref={detailsRef} className="relative md:hidden">
      <summary className="cursor-pointer list-none rounded-lg border border-[var(--mkt-line)] bg-white px-3 py-2 text-sm text-[var(--mkt-ink)] [&::-webkit-details-marker]:hidden">
        Meniu
      </summary>
      <nav
        aria-label="Navigare marketing"
        className="absolute right-0 z-50 mt-2 flex min-w-44 flex-col gap-1 rounded-xl border border-[var(--mkt-line)] bg-white p-2 shadow-lg"
      >
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-lg px-3 py-2 text-sm text-[var(--mkt-ink)] hover:bg-[var(--mkt-fog)]"
            onClick={() => {
              if (detailsRef.current) detailsRef.current.open = false;
            }}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
