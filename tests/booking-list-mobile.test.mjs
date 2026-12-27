import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const list = readFileSync(
  join(root, "app/admin/bookings/components/BookingsGroupedList.tsx"),
  "utf8",
);

test("past booking cards stack review actions under the booking on phones", () => {
  assert.match(list, /flex flex-col items-stretch gap-3 sm:flex-row/);
  assert.match(list, /w-full sm:w-auto sm:max-w-\[220px\]/);
});
