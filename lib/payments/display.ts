export const refundPolicyVersion = "staging_full_v1";
export const refundPolicyText = "Plată de test. Dacă anulezi programarea sau intervalul expiră înainte de confirmare, suma este rambursată integral în Stripe Test Mode.";

export function formatPaymentAmount(minor: number) {
  return new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(minor / 100);
}
