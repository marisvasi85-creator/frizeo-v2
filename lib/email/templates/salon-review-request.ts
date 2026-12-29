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
  logoUrl?: string | null;
  unsubscribeUrl?: string | null;
}): string {
  const first = escapeHtml(clientFirstName(input.clientName));
  const salon = escapeHtml(input.salonName);
  const url = escapeHtml(input.reviewUrl);
  const update = input.purpose === "update";
  const logo = input.logoUrl ? escapeHtml(input.logoUrl) : null;
  const unsubscribe = input.unsubscribeUrl ? escapeHtml(input.unsubscribeUrl) : null;

  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; color: #111; background:#fff;">
      ${logo ? `<img src="${logo}" alt="${salon}" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:cover;border-radius:16px;margin:0 auto 24px;" />` : ""}
      <p style="margin: 0 0 16px;">Salut, ${first}!</p>
      <p style="margin: 0 0 16px;">Îți mulțumim că ai ales salonul nostru. Ne-ar plăcea să aflăm cum a fost experiența ta.</p>
      <p style="margin: 0 0 20px;">${
        update
          ? "Poți actualiza recenzia pe care ai lăsat-o deja pentru acest salon."
          : "Părerea ta ne ajută să ne îmbunătățim serviciile și îi ajută pe ceilalți clienți să ne cunoască."
      }</p>
      <p style="margin: 0 0 20px;">
        <a href="${url}" style="display: inline-block; background: #111; color: #fff; text-decoration: none; padding: 12px 18px; border-radius: 8px;">
          ${update ? "Actualizează recenzia" : "Lasă o recenzie"}
        </a>
      </p>
      <p style="margin: 0 0 16px;">Durează mai puțin de un minut.</p>
      <p style="margin: 0 0 8px;">Îți mulțumim și te așteptăm cu drag la următoarea vizită!</p>
      <p style="margin: 0 0 20px;">Echipa ${salon}</p>
      <p style="margin: 0 0 16px; font-size: 13px; color: #555;">
        Dacă butonul nu funcționează, copiază acest link:<br />
        <a href="${url}">${url}</a>
      </p>
      <p style="margin: 24px 0 0; font-size: 12px; color: #888;">
        Frizeo • Sistem de programări online
      </p>
      ${unsubscribe ? `<p style="margin:12px 0 0;font-size:12px;color:#888;"><a href="${unsubscribe}" style="color:#666;">Nu mai doresc solicitări de recenzii</a></p>` : ""}
    </div>
  `;
}
