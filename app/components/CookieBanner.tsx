"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CONSENT_STORAGE_KEY,
  notifyConsentChange,
} from "@/lib/analytics/consent";

const AUTH_PATHS = ["/login", "/reset-password", "/accept-invite"];
const BANNER_OFFSET_VAR = "--cookie-banner-offset";

export default function CookieBanner() {
  const pathname = usePathname();
  const bannerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  const isAuthPage = AUTH_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
  const isAdminPage =
    pathname === "/admin" || pathname.startsWith("/admin/");

  useEffect(() => {
    if (isAuthPage || isAdminPage) return;
    if (localStorage.getItem(CONSENT_STORAGE_KEY)) return;
    setVisible(true);
  }, [isAuthPage, isAdminPage]);

  useEffect(() => {
    const root = document.documentElement;
    if (!visible || isAuthPage || isAdminPage) {
      root.style.removeProperty(BANNER_OFFSET_VAR);
      return;
    }

    const node = bannerRef.current;
    if (!node) return;

    const syncOffset = () => {
      root.style.setProperty(BANNER_OFFSET_VAR, `${node.offsetHeight}px`);
    };
    syncOffset();
    const observer = new ResizeObserver(syncOffset);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty(BANNER_OFFSET_VAR);
    };
  }, [visible, isAuthPage, isAdminPage]);

  function accept() {
    localStorage.setItem(CONSENT_STORAGE_KEY, "accepted");
    notifyConsentChange();
    setVisible(false);
  }

  function decline() {
    localStorage.setItem(CONSENT_STORAGE_KEY, "essential");
    notifyConsentChange();
    setVisible(false);
  }

  if (!visible || isAuthPage || isAdminPage) return null;

  return (
    <div
      ref={bannerRef}
      role="dialog"
      aria-label="Consimțământ cookies"
      className="pointer-events-none fixed bottom-0 left-0 right-0 z-[100] p-4 md:p-6"
    >
      <div className="pointer-events-auto max-w-4xl mx-auto bg-[#161618] border border-white/10 text-white rounded-xl p-5 shadow-2xl flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex-1 text-sm text-white/80">
          Folosim cookie-uri esențiale pentru autentificare. Dacă accepți,
          încărcăm Meta Pixel, TikTok Pixel, Google Analytics și Microsoft
          Clarity, pentru măsurarea vizitelor și, la Clarity, pentru modul de
          utilizare. Poți refuza cu Doar esențiale. Site-ul funcționează și
          fără ele. Poți schimba alegerea oricând din Preferințe cookies.{" "}
          <Link href="/cookies" className="text-blue-400 underline">
            Politica cookies
          </Link>
          .
        </div>

        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={decline}
            className="px-4 py-2 rounded-lg text-sm bg-white/10 hover:bg-white/15"
          >
            Doar esențiale
          </button>
          <button
            type="button"
            onClick={accept}
            className="px-4 py-2 rounded-lg text-sm bg-white text-black font-medium"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
