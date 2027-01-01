"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import { getAnalyticsConfig } from "@/lib/analytics/config";
import {
  hasAnalyticsConsent,
  hasAnyOptionalConsent,
  hasMarketingConsent,
  onConsentChange,
} from "@/lib/analytics/consent";
import {
  isAcquisitionPath,
  trackFirstPartyEvent,
} from "@/lib/analytics/firstParty";
import {
  flushPendingTrackers,
  grantClarityConsent,
  markAnalyticsReady,
  trackPageView,
} from "@/lib/analytics/track";

function AnalyticsInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const config = getAnalyticsConfig();
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const consent = analyticsConsent || marketingConsent;
  const [ready, setReady] = useState(false);
  const skipInitialPageView = useRef(true);
  const lastFirstPartyPage = useRef("");
  const isAdminRoute =
    pathname === "/admin" || pathname.startsWith("/admin/");
  const isSensitiveRoute = pathname === "/access-request";

  useLayoutEffect(() => {
    // Read localStorage after mount to avoid SSR mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- consent lives in localStorage
    setAnalyticsConsent(hasAnalyticsConsent());
    setMarketingConsent(hasMarketingConsent());
  }, []);

  useEffect(() => {
    return onConsentChange(() => {
      setAnalyticsConsent(hasAnalyticsConsent());
      setMarketingConsent(hasMarketingConsent());
    });
  }, []);

  useEffect(() => {
    if (!consent || isSensitiveRoute) return;

    const poll = window.setInterval(() => {
      if (document.hidden) return;
      flushPendingTrackers();
      if (
        window.fbq ||
        window.ttq ||
        window.gtag ||
        window.dataLayer ||
        window.clarity
      ) {
        markAnalyticsReady();
        setReady(true);
      }
    }, 100);
    const stop = window.setTimeout(() => window.clearInterval(poll), 8000);

    return () => {
      window.clearInterval(poll);
      window.clearTimeout(stop);
    };
  }, [consent, isSensitiveRoute]);

  useEffect(() => {
    if (isSensitiveRoute || !analyticsConsent || !isAcquisitionPath(pathname)) return;
    const pageKey = `${pathname}?${searchParams.toString()}`;
    if (lastFirstPartyPage.current === pageKey) return;
    lastFirstPartyPage.current = pageKey;
    void trackFirstPartyEvent("page_view");
  }, [pathname, searchParams, analyticsConsent, isSensitiveRoute]);

  useEffect(() => {
    if (isAdminRoute || isSensitiveRoute || !consent || !ready) return;
    if (skipInitialPageView.current) {
      skipInitialPageView.current = false;
      return;
    }
    trackPageView(pathname, searchParams.toString());
  }, [pathname, searchParams, consent, ready, isAdminRoute, isSensitiveRoute]);

  // Keep Clarity session cookies active once Frizeo consent is granted (EEA).
  useEffect(() => {
    if (!analyticsConsent || isSensitiveRoute || !config.clarityProjectId) return;
    grantClarityConsent();
  }, [analyticsConsent, isSensitiveRoute, config.clarityProjectId, ready]);

  function onScriptLoaded() {
    markAnalyticsReady();
    setReady(true);
  }

  if (isSensitiveRoute || !hasAnyOptionalConsent() || !config.isConfigured) return null;

  // Keep Clarity mounted across routes (including /admin) so SPA sessions
  // are not torn down on soft navigation. Init only once via boot guard.
  const usesClarity = analyticsConsent && Boolean(config.clarityProjectId);
  const clarityScript = usesClarity ? (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      onLoad={onScriptLoaded}
    >
      {`
        (function(c,l,a,r,i,t,y){
          if (c.__frizeoClarityBooted) {
            if (typeof c[a] === 'function') {
              c[a]('consentv2', { ad_Storage: ${marketingConsent ? "'granted'" : "'denied'"}, analytics_Storage: 'granted' });
            }
            return;
          }
          c.__frizeoClarityBooted = true;
          c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
          t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
          y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          c[a]('consentv2', { ad_Storage: ${marketingConsent ? "'granted'" : "'denied'"}, analytics_Storage: 'granted' });
        })(window, document, "clarity", "script", ${JSON.stringify(config.clarityProjectId)});
      `}
    </Script>
  ) : null;

  const usesGtm = analyticsConsent && Boolean(config.gtmId);
  const usesMeta = marketingConsent && Boolean(config.metaPixelId);
  const usesGa = analyticsConsent && !usesGtm && Boolean(config.gaMeasurementId);
  const usesTikTok = marketingConsent && Boolean(config.tiktokPixelId);

  return (
    <>
      {usesGtm && (
        <>
          <Script id="gtm-loader" strategy="afterInteractive" onLoad={onScriptLoaded}>
            {`
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','${config.gtmId}');
            `}
          </Script>
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${config.gtmId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
              title="Google Tag Manager"
            />
          </noscript>
        </>
      )}

      {usesMeta && (
        <>
          <Script id="meta-pixel" strategy="afterInteractive" onLoad={onScriptLoaded}>
            {`
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              (function () {
                var params = new URLSearchParams(window.location.search);
                var testCode = params.get('test_event_code') || ${JSON.stringify(config.metaTestEventCode)};
                var pixelId = ${JSON.stringify(config.metaPixelId)};
                if (testCode) {
                  fbq('init', pixelId, {}, { test_event_code: testCode });
                } else {
                  fbq('init', pixelId);
                }
                var isAdmin = location.pathname === '/admin' || location.pathname.indexOf('/admin/') === 0;
                if (!isAdmin) {
                  fbq('track', 'PageView');
                }
                window.__frizeoMetaReady = true;
              })();
            `}
          </Script>
          <noscript>
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${config.metaPixelId}&ev=PageView&noscript=1`}
              alt=""
            />
          </noscript>
        </>
      )}

      {usesGa && (
        <>
          <Script id="ga-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', ${JSON.stringify(config.gaMeasurementId)}, { send_page_view: false });
              var isAdmin = location.pathname === '/admin' || location.pathname.indexOf('/admin/') === 0;
              if (!isAdmin) {
                gtag('event', 'page_view', {
                  page_path: window.location.pathname + window.location.search,
                });
              }
              window.__frizeoGaReady = true;
            `}
          </Script>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${config.gaMeasurementId}`}
            strategy="afterInteractive"
            onLoad={onScriptLoaded}
          />
        </>
      )}

      {usesTikTok && (
        <Script id="tiktok-pixel" strategy="afterInteractive" onLoad={onScriptLoaded}>
          {`
            !function (w, d, t) {
              w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];
              ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];
              ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};
              for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);
              ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};
              ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;
              ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};
              n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;
              e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
              ttq.load(${JSON.stringify(config.tiktokPixelId)});
              ttq.grantConsent();
              var isAdmin = location.pathname === '/admin' || location.pathname.indexOf('/admin/') === 0;
              if (!isAdmin) {
                ttq.page();
              }
              window.__frizeoTikTokReady = true;
            }(window, document, 'ttq');
          `}
        </Script>
      )}

      {clarityScript}
    </>
  );
}

export default function AnalyticsProvider() {
  return (
    <Suspense fallback={null}>
      <AnalyticsInner />
    </Suspense>
  );
}
