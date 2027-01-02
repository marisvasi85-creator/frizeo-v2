import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const modal = readFileSync(
  join(root, "app/admin/bookings/components/EditBookingModal.tsx"),
  "utf8",
);

test("booking edit dialog stays above the mobile tab bar and fits the calendar", () => {
  assert.match(modal, /z-\[100\]/);
  assert.match(modal, /pb-24/);
  assert.match(modal, /overflow-x-hidden/);
  assert.match(modal, /table-layout: fixed/);
  assert.match(modal, /--rdp-day-width: 100%/);
});
