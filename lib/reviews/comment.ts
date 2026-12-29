export const REVIEW_COMMENT_MAX = 800;

export function sanitizeReviewComment(
  value: unknown,
): { ok: true; comment: string } | { ok: false; message: string } {
  if (value == null || value === "") return { ok: true, comment: "" };
  if (typeof value !== "string") {
    return { ok: false, message: "Comentariul nu este valid." };
  }
  if (value.length > REVIEW_COMMENT_MAX) {
    return {
      ok: false,
      message: `Comentariul poate avea cel mult ${REVIEW_COMMENT_MAX} de caractere.`,
    };
  }
  const comment = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim();
  return { ok: true, comment };
}
