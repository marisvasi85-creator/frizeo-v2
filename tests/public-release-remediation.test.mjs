import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { formatPublicBookingWhen } from "../lib/booking/publicBookingWhen.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

test("booking summary includes the selected date and time", () => {
  assert.equal(formatPublicBookingWhen("2026-12-28", "09:00:00"), "28 decembrie 2026 · 09:00");
  const bookingClient = read("app/booking/[barberId]/components/BookingClient.tsx");
  assert.match(bookingClient, /date=\{date\}/);
  assert.match(bookingClient, /time=\{selectedSlot\}/);
  assert.match(read("app/booking/[barberId]/components/PublicServiceChoices.tsx"), /formatPublicBookingWhen\(date, time\)/);
  assert.match(bookingClient, /Mențiuni \(opțional\)/);
  assert.doesNotMatch(bookingClient, /Mentiuni \(opțional\)/);
});

test("cookie banner reserves space and keeps the consent actions", () => {
  const banner = read("app/components/CookieBanner.tsx");
  const css = read("app/globals.css");
  assert.match(banner, /CONSENT_STORAGE_KEY/);
  assert.match(banner, /--cookie-banner-offset/);
  assert.match(banner, /pointer-events-none/);
  assert.match(banner, /Doar esențiale/);
  assert.match(banner, /Accept/);
  assert.match(banner, /Salvează preferințele/);
  assert.match(banner, /Analiză: Google Analytics și Microsoft Clarity/);
  assert.match(banner, /Marketing: Meta Pixel și TikTok Pixel/);
  assert.match(css, /padding-bottom: var\(--cookie-banner-offset, 0px\)/);
});

test("marketing header exposes the public links on small screens", () => {
  const layout = read("app/(marketing)/layout.tsx");
  const menu = read("app/(marketing)/MarketingMobileNav.tsx");
  assert.match(layout, /MarketingMobileNav/);
  assert.match(menu, /aria-label="Navigare marketing"/);
  assert.match(menu, /href: "\/pricing"/);
  assert.match(menu, /detailsRef.current.open = false/);
  assert.match(menu, /Meniu/);
  assert.match(layout, /href="\/frizerii"/);
  assert.match(layout, /href="\/faq"/);
});

test("marketplace empty map copy stays visitor-facing", () => {
  const map = read("app/(marketing)/frizerii/DirectoryMap.tsx");
  const city = read("app/(marketing)/frizerii/[city]/page.tsx");
  const directory = read("app/(marketing)/frizerii/MarketplaceDirectory.tsx");
  assert.doesNotMatch(map, /lat\/lng/);
  assert.doesNotMatch(city, /lat\/lng|Admin → Salon/);
  assert.match(directory, /recenzie a salonului/);
  assert.match(directory, /recenzii ale salonului/);
});

test("legal pages wrap long URLs and style section headings", () => {
  const layout = read("app/components/LegalPageLayout.tsx");
  assert.match(layout, /\[&_code\]:break-all/);
  assert.match(layout, /\[&_h2\]:text-xl/);
});
