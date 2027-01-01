"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CONSENT_OPEN_EVENT,
  CONSENT_STORAGE_KEY,
  getConsentPreferences,
  saveConsentPreferences,
} from "@/lib/analytics/consent";

const AUTH_PATHS = ["/login", "/reset-password", "/accept-invite"];
const BANNER_OFFSET_VAR = "--cookie-banner-offset";

export default function CookieBanner() {
  const pathname = usePathname();
  const bannerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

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
    const open = () => {
      const current = getConsentPreferences();
      setAnalytics(current.analytics);
      setMarketing(current.marketing);
      setCustomize(true);
      setVisible(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, open);
  }, []);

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
  }, [visible, customize, isAuthPage, isAdminPage]);

  function save(next: { analytics: boolean; marketing: boolean }) {
    saveConsentPreferences(next);
    setVisible(false);
    setCustomize(false);
  }

  if (!visible || isAuthPage || isAdminPage) return null;

  return (
    <div
      ref={bannerRef}
      role="dialog"
      aria-label="Consimțământ cookies"
      className="pointer-events-none fixed bottom-0 left-0 right-0 z-[100] p-4 md:p-6"
    >
      <div className="pointer-events-auto max-w-4xl mx-auto bg-[#161618] border border-white/10 text-white rounded-xl p-5 shadow-2xl flex flex-col gap-4">
        <div className="text-sm text-white/80">
          Folosim cookie-uri esențiale pentru autentificare. Analiza și
          marketingul pornesc separat, numai dacă le alegi. Poți refuza cu Doar
          esențiale. Site-ul funcționează și fără cookie-urile opționale.{" "}
          <Link href="/cookies" className="text-blue-400 underline">
            Politica cookies
          </Link>
          .
        </div>

        {customize ? (
          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={analytics}
                onChange={(event) => setAnalytics(event.target.checked)}
              />
              <span>Analiză: Google Analytics și Microsoft Clarity.</span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={marketing}
                onChange={(event) => setMarketing(event.target.checked)}
              />
              <span>Marketing: Meta Pixel și TikTok Pixel.</span>
            </label>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => save({ analytics: false, marketing: false })}
            className="px-4 py-2 rounded-lg text-sm bg-white/10 hover:bg-white/15"
          >
            Doar esențiale
          </button>
          <button
            type="button"
            onClick={() => setCustomize((value) => !value)}
            className="px-4 py-2 rounded-lg text-sm bg-white/10 hover:bg-white/15"
          >
            Preferințe
          </button>
          {customize ? (
            <button
              type="button"
              onClick={() => save({ analytics, marketing })}
              className="px-4 py-2 rounded-lg text-sm bg-white text-black font-medium"
            >
              Salvează preferințele
            </button>
          ) : (
            <button
              type="button"
              onClick={() => save({ analytics: true, marketing: true })}
              className="px-4 py-2 rounded-lg text-sm bg-white text-black font-medium"
            >
              Accept
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
