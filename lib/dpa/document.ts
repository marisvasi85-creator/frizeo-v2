import { createHash } from "node:crypto";
import { isIsolatedStaging, phase1Enabled } from "@/lib/billing/phase1";
import {
  DPA_CANONICAL_TEXT_2026_11_15,
  DPA_CANONICAL_TEXT_2027_01_02,
  DPA_CANONICAL_TEXT_2027_01_04,
} from "@/lib/dpa/canonicalText";

export const DPA_LEGACY_VERSION = "dpa-2026-11-15";
export const DPA_LEGACY_VERSION_DATE = "15 noiembrie 2026";
export const DPA_STAGING_PREVIOUS_VERSION = "dpa-2027-01-01";
export const DPA_STAGING_PREVIOUS_VERSION_DATE = "1 ianuarie 2027";
export const DPA_STAGING_VERSION = "dpa-2027-01-02";
export const DPA_STAGING_VERSION_DATE = "1 ianuarie 2027";
export const DPA_PRODUCTION_PREVIOUS_VERSION = "dpa-2027-01-03";
export const DPA_PRODUCTION_PREVIOUS_VERSION_DATE = "1 ianuarie 2027";
export const DPA_PRODUCTION_VERSION = "dpa-2027-01-04";
export const DPA_PRODUCTION_VERSION_DATE = "2 ianuarie 2027";

const productionDocument = phase1Enabled() && !isIsolatedStaging();

export const DPA_VERSION = productionDocument
  ? DPA_PRODUCTION_VERSION
  : phase1Enabled()
    ? DPA_STAGING_VERSION
    : DPA_LEGACY_VERSION;
export const DPA_VERSION_DATE = productionDocument
  ? DPA_PRODUCTION_VERSION_DATE
  : phase1Enabled()
    ? DPA_STAGING_VERSION_DATE
    : DPA_LEGACY_VERSION_DATE;
export const DPA_CANONICAL_TEXT = productionDocument
  ? DPA_CANONICAL_TEXT_2027_01_04
  : phase1Enabled()
    ? DPA_CANONICAL_TEXT_2027_01_02
    : DPA_CANONICAL_TEXT_2026_11_15;

export function dpaDocumentHash(text: string = DPA_CANONICAL_TEXT): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
