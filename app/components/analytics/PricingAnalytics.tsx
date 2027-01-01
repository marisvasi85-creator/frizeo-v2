"use client";

import { useEffect, useRef } from "react";
import { hasAnyOptionalConsent, onConsentChange } from "@/lib/analytics/consent";
import { trackFirstPartyEventOnce } from "@/lib/analytics/firstParty";
import { flushPendingTrackers, trackViewContent } from "@/lib/analytics/track";

export default function PricingAnalytics() {
  const sent = useRef(false);

  useEffect(() => {
    function maybeTrack() {
      if (sent.current || !hasAnyOptionalConsent()) return;
      sent.current = true;
      void trackFirstPartyEventOnce("pricing_view", "pricing");
      trackViewContent("Pricing");
      flushPendingTrackers();
    }

    maybeTrack();
    return onConsentChange(maybeTrack);
  }, []);

  return null;
}
