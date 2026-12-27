export function formatPublicBookingWhen(date: string, time: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const clock = time.slice(0, 5);
  if (!match) return `${date} · ${clock}`;
  const label = new Intl.DateTimeFormat("ro-RO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
  return `${label} · ${clock}`;
}
