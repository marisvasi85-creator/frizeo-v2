import {
  DPA_CANONICAL_TEXT_2026_11_15,
  DPA_CANONICAL_TEXT_2027_01_01,
  DPA_CANONICAL_TEXT_2027_01_02,
} from "@/lib/dpa/canonicalText";
import {
  DPA_LEGACY_VERSION,
  DPA_LEGACY_VERSION_DATE,
  DPA_STAGING_PREVIOUS_VERSION,
  DPA_STAGING_PREVIOUS_VERSION_DATE,
  DPA_STAGING_VERSION,
  DPA_STAGING_VERSION_DATE,
} from "@/lib/dpa/document";

export type DpaVersionRecord = {
  version: string;
  date: string;
  text: string;
};

const ACCEPTABLE: Record<string, DpaVersionRecord> = {
  [DPA_LEGACY_VERSION]: {
    version: DPA_LEGACY_VERSION,
    date: DPA_LEGACY_VERSION_DATE,
    text: DPA_CANONICAL_TEXT_2026_11_15,
  },
  [DPA_STAGING_PREVIOUS_VERSION]: {
    version: DPA_STAGING_PREVIOUS_VERSION,
    date: DPA_STAGING_PREVIOUS_VERSION_DATE,
    text: DPA_CANONICAL_TEXT_2027_01_01,
  },
  [DPA_STAGING_VERSION]: {
    version: DPA_STAGING_VERSION,
    date: DPA_STAGING_VERSION_DATE,
    text: DPA_CANONICAL_TEXT_2027_01_02,
  },
};

export function dpaVersionRecord(version: string): DpaVersionRecord | null {
  return ACCEPTABLE[version] ?? null;
}
