import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

const surfaces = [
  "app/(marketing)/layout.tsx",
  "app/components/LegalPageLayout.tsx",
  "app/login/page.tsx",
  "app/signup/page.tsx",
  "app/admin/components/Sidebar.tsx",
];

test("the official mark sits beside Frizeo without a second accessible name", () => {
  const mark = read("app/components/FrizeoMark.tsx");
  assert.match(mark, /src="\/brand\/frizeo-logo-120\.png"/);
  assert.match(mark, /alt=""/);
  assert.match(mark, /aria-hidden="true"/);
  assert.match(mark, />Frizeo</);
  for (const path of surfaces) {
    const source = read(path);
    assert.match(source, /FrizeoMark/);
    assert.doesNotMatch(source, /<img[^>]+alt="Frizeo"/);
  }
});

test("public booking pages do not take the Frizeo header mark", () => {
  for (const path of [
    "app/booking/[barberId]/page.tsx",
    "app/booking/salon/[slug]/page.tsx",
    "app/booking/salon/[slug]/[barberSlug]/page.tsx",
  ]) {
    assert.equal(read(path).includes("FrizeoMark"), false);
  }
});

test("favicon.ico contains the official 32px icon", () => {
  const ico = readFileSync(join(root, "app/favicon.ico"));
  const png = readFileSync(join(root, "app/icon.png"));
  assert.equal(ico.subarray(0, 4).equals(Buffer.from([0, 0, 1, 0])), true);
  assert.equal(ico.includes(png), true);
});

test("review branches cancel Vercel builds and staging still builds", () => {
  const script = read("scripts/vercel-skip-review-branches.sh");
  assert.match(script, /cursor\/tiktok-brand-mark-7518/);
  assert.match(script, /cursor\/tiktok-staging-tenant-access-7518/);
  assert.match(script, /cursor\/tiktok-token-refresh-7518/);
  assert.match(script, /exit 0/);
  assert.match(script, /exit 1/);
  assert.match(read("vercel.json"), /vercel-skip-review-branches\.sh/);
});
