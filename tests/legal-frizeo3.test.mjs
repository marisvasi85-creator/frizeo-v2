import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readRepo(relativePath) {
  return readFileSync(join(root, relativePath), "utf8");
}

test("Frizeo 3.0 legal copy follows the staging catalog and implemented payments", () => {
  const terms = readRepo("app/terms/page.tsx");
  const privacy = readRepo("app/privacy/page.tsx");
  const cookies = readRepo("app/cookies/page.tsx");
  const account = readRepo("app/stergere-cont/page.tsx");
  const refund = readRepo("app/anulare-rambursare/page.tsx");
  const footer = readRepo("app/components/Footer.tsx");
  const booking = readRepo("app/booking/[barberId]/components/BookingClient.tsx");

  assert.match(terms, /commercial\.base/);
  assert.match(terms, /commercial\.extra/);
  assert.match(terms, /commercial\.freeSeats/);
  assert.match(terms, /Nu există trial automat/);
  assert.match(terms, /SMS și WhatsApp nu sunt disponibile comercial/);
  assert.match(terms, /beneficiul contractat/);
  assert.doesNotMatch(terms, /SMS se cumpără separat/);
  assert.match(privacy, /Stripe Connect/);
  assert.match(privacy, /\/stergere-cont/);
  assert.match(privacy, /\/anulare-rambursare/);
  assert.match(cookies, /Stripe Connect/);
  assert.match(cookies, /Preferințe cookies/);
  assert.match(cookies, /Cookie-uri de analiză/);
  assert.match(cookies, /Cookie-uri de marketing/);
  assert.match(terms, /2019\/1150/);
  assert.match(terms, /alfabetică/);
  assert.match(terms, /Programare verificată/);
  assert.match(terms, /formular separat de contestare/);
  assert.match(terms, /Frizeo Email/);
  assert.match(privacy, /Frizeo Email/);
  assert.match(privacy, /acordul pentru marketing/);
  assert.match(privacy, /\/email\/unsubscribe/);
  assert.match(account, /7 zile de grație/);
  assert.match(account, /nu se șterg din baza de date/);
  assert.match(refund, /Stripe Test Mode/);
  assert.match(refund, /10 minute/);
  assert.match(refund, /rambursează\s+integral/);
  assert.match(refund, /Neprezentarea nu pornește singură/);
  assert.match(footer, /href="\/stergere-cont"/);
  assert.match(footer, /href="\/anulare-rambursare"/);
  assert.match(booking, /href="\/anulare-rambursare"/);
});
