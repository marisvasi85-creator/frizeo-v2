import { clientFirstName } from "@/lib/reviews/displayName";
import { escapeHtml } from "@/lib/reviews/reviewLinks";

export function salonReviewRequestSubject(
  salonName: string,
  purpose: "create" | "update" = "create",
): string {
  if (purpose === "update") return `Actualizează recenzia ta la ${salonName}`;
  return `Cum a fost vizita ta la ${salonName}?`;
}

export function salonReviewRequestTemplate(input: {
  clientName: string;
  salonName: string;
  reviewUrl: string;
  purpose?: "create" | "update";
}): string {
  const first = escapeHtml(clientFirstName(input.clientName));
  const salon = escapeHtml(input.salonName);
  const url = escapeHtml(input.reviewUrl);
  const update = input.purpose === "update";

  return `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 20px; color: #111;">
      <p style="margin: 0 0 16px;">Salut, ${first}!</p>
      <p style="margin: 0 0 16px;">Îți mulțumim că ai ales ${salon}.</p>
      <p style="margin: 0 0 20px;">${
        update
          ? "Poți actualiza recenzia pe care ai lăsat-o deja pentru acest salon."
          : "Părerea ta contează! Spune-ne cum a fost experiența ta la salon."
      }</p>
      <p style="margin: 0 0 20px;">
        <a href="${url}" style="display: inline-block; background: #111; color: #fff; text-decoration: none; padding: 12px 18px; border-radius: 8px;">
          ${update ? "Actualizează recenzia" : "Lasă o recenzie"}
        </a>
      </p>
      <p style="margin: 0 0 16px;">Durează mai puțin de un minut.</p>
      <p style="margin: 0 0 16px; font-size: 13px; color: #555;">
        Dacă butonul nu funcționează, copiază acest link:<br />
        <a href="${url}">${url}</a>
      </p>
      <p style="margin: 24px 0 0; font-size: 12px; color: #888;">
        Frizeo • Sistem de programări online
      </p>
    </div>
  `;
}
