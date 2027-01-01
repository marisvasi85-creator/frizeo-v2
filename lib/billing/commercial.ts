export const commercial = {
  version: "p6v1",
  freeSeats: 5,
  base: 69, extra: 39, automations: 5,
  welcome: { whatsapp: 20, sms: 10, marketing_ai: 10, assistant: 5, email: 50, days: 90, reportDays: 7 },
  monthly: {
    whatsapp: [200, 150], sms: [0, 0], marketing_ai: [100, 50],
    assistant: [50, 25], email: [500, 250],
  },
  packs: {
    sms: [[100,35],[250,79],[500,149],[1000,289]],
    whatsapp: [[100,25],[300,65],[500,99],[1000,189]],
    marketing_ai: [[50,9],[150,19],[500,49],[1000,89]],
  },
} as const;

export function quotePro(seats: number, active = 0) {
  if (!Number.isSafeInteger(active) || active < 0 || !Number.isSafeInteger(seats)
      || seats < Math.max(1, active)) throw new RangeError("invalid_team_size");
  const extra = seats - 1;
  const amount = commercial.base + extra * commercial.extra;
  if (!Number.isSafeInteger(amount * 100)) throw new RangeError("amount_overflow");
  const quota = (key: keyof typeof commercial.monthly) => {
    const [base, increment] = commercial.monthly[key];
    return base + extra * increment;
  };
  return { amount, extra, seats, whatsapp: quota("whatsapp"), sms: quota("sms"),
    marketing_ai: quota("marketing_ai"), assistant: quota("assistant"), email: quota("email") };
}

export function subscriptionItems(active: number, seats: number, base: string, extra: string) {
  const quote = quotePro(seats, active);
  if (!base || !extra || base === extra) throw new Error("invalid_price_configuration");
  return [{ price: base, quantity: 1 }, ...(quote.extra ? [{ price: extra, quantity: quote.extra }] : [])];
}
