import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { formatPublicBookingWhen } from "../lib/booking/publicBookingWhen.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

test("marketing header exposes the public links on small screens", () => {
  const layout = read("app/(marketing)/layout.tsx");
  const menu = read("app/(marketing)/MarketingMobileNav.tsx");
  assert.match(layout, /MarketingMobileNav/);
  assert.match(menu, /aria-label="Navigare marketing"/);
  assert.match(menu, /href: "\/pricing"/);
  assert.match(menu, /detailsRef.current.open = false/);
  assert.match(menu, /Meniu/);
});

test("directory map popup uses text nodes and visitor-facing empty copy", () => {
  const map = read("app/(marketing)/frizerii/DirectoryMap.tsx");
  const city = read("app/(marketing)/frizerii/[city]/page.tsx");
  assert.match(map, /document.createElement\("a"\)/);
  assert.match(map, /encodeURIComponent\(salon.slug\)/);
  assert.doesNotMatch(map, /lat\/lng/);
  assert.doesNotMatch(city, /lat\/lng|Admin → Salon/);
});

test("booking summary includes the selected date and time", () => {
  assert.equal(formatPublicBookingWhen("2026-12-28", "09:00:00"), "28 decembrie 2026 · 09:00");
  const bookingClient = read("app/booking/[barberId]/components/BookingClient.tsx");
  assert.match(bookingClient, /date=\{date\}/);
  assert.match(bookingClient, /time=\{selectedSlot\}/);
  assert.match(
    read("app/booking/[barberId]/components/PublicServiceChoices.tsx"),
    /formatPublicBookingWhen\(date, time\)/,
  );
});

test("past booking cards stack review actions under the booking on phones", () => {
  const list = read("app/admin/bookings/components/BookingsGroupedList.tsx");
  assert.match(list, /muted \? "flex-col sm:flex-row/);
  assert.match(list, /w-full sm:w-auto sm:max-w-\[220px\]/);
});

test("new booking submit stays clear of the mobile assistant button", () => {
  const add = read("app/admin/bookings/new/AddBookingClient.tsx");
  assert.match(add, /pr-16 md:pr-0/);
});

test("booking edit dialog stays above the mobile tab bar and fits the calendar", () => {
  const modal = read("app/admin/bookings/components/EditBookingModal.tsx");
  assert.match(modal, /z-\[100\]/);
  assert.match(modal, /pb-24/);
  assert.match(modal, /overflow-x-hidden/);
  assert.match(modal, /table-layout: fixed/);
  assert.match(modal, /--rdp-day-width: 100%/);
});
