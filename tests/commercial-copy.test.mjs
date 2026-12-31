import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { commercial } from "../lib/billing/commercial.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readRepo(relativePath) {
  return readFileSync(join(root, relativePath), "utf8");
}

test("commercial catalog stays Free, Pro 69 and extra barber 39", () => {
  assert.equal(commercial.base, 69);
  assert.equal(commercial.extra, 39);
  assert.equal(commercial.freeSeats, 5);
});

test("public commercial sources use the Phase 6 catalog and keep WhatsApp unavailable", () => {
  const files = [
    "app/(marketing)/page.tsx",
    "app/(marketing)/pricing/page.tsx",
    "app/(marketing)/marketing-ai/page.tsx",
    "app/(marketing)/faq/page.tsx",
    "app/(marketing)/contact/page.tsx",
    "app/(marketing)/programari-online-frizerie/page.tsx",
    "lib/site/faqContent.ts",
    "lib/site/jsonLd.ts",
    "lib/billing/pricingOffer.ts",
  ];

  for (const file of files) {
    const source = readRepo(file);
    assert.doesNotMatch(source, /Welcome Pack/, `${file} should not advertise Welcome Pack`);
  }

  const pricing = readRepo("lib/billing/pricingOffer.ts");
  assert.match(pricing, /commercial\.base/);
  assert.match(pricing, /commercial\.extra/);
  assert.match(pricing, /beneficiile contractate/);

  const jsonLd = readRepo("lib/site/jsonLd.ts");
  assert.match(jsonLd, /getPricingOffer/);

  const faq = readRepo("lib/site/faqContent.ts");
  assert.match(faq, /WhatsApp pentru mesajele salonului nu este disponibil comercial/);
  assert.match(faq, /phase1Enabled\(\)/);

  const pricingPage = readRepo("app/(marketing)/pricing/page.tsx");
  assert.match(pricingPage, /WhatsApp nu este disponibil comercial/);
  assert.match(pricingPage, /SMS-ul pe oferta nouă nu este încă disponibil/);
  assert.doesNotMatch(pricingPage, /Pachete suplimentare de test/);
  assert.doesNotMatch(pricingPage, /SMS cu credite separate/);

  const llms = readRepo("public/llms.txt");
  assert.match(llms, /Pro: 69/);
  assert.match(llms, /39 for each extra barber/);
  assert.doesNotMatch(llms, /Pro: 79/);
  assert.doesNotMatch(llms, /30-day trial/);
});
