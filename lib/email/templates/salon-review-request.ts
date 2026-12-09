import { clientFirstName } from "@/lib/reviews/displayName";
import { escapeHtml } from "@/lib/reviews/reviewLinks";

export function salonReviewRequestSubject(salonName: string): string {
  return `Cum a fost vizita ta la ${salonName}?`;
}

export function salonReviewRequestTemplate(input: {
  clientName: string;
  salonName: string;
  reviewUrl: string;
}): string {
  const first = escapeHtml(clientFirstName(input.clientName));
  const salon = escapeHtml(input.salonName);
  const url = escapeHtml(input.reviewUrl);

  return `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 20px; color: #111;">
      <p style="margin: 0 0 16px;">Salut, ${first}!</p>
      <p style="margin: 0 0 16px;">Îți mulțumim că ai ales ${salon}.</p>
      <p style="margin: 0 0 20px;">Părerea ta contează! Spune-ne cum a fost experiența ta la salon.</p>
      <p style="margin: 0 0 20px;">
        <a href="${url}" style="display: inline-block; background: #111; color: #fff; text-decoration: none; padding: 12px 18px; border-radius: 8px;">
          Lasă o recenzie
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
