import { randomBytes } from "node:crypto";
import { getAppUrl } from "@/lib/app/getAppUrl";

export function generateReviewToken(): string {
  return randomBytes(32).toString("base64url");
}

export function reviewUrlForToken(token: string): string {
  const base = getAppUrl().replace(/\/$/, "");
  return `${base}/review/${encodeURIComponent(token)}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
