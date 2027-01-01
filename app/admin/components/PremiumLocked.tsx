import Link from "next/link";

export default function PremiumLocked({ message }: { message: string }) {
  return (
    <section className="space-y-3 rounded-2xl border border-frz-line bg-frz-card p-5">
      <p className="text-sm text-frz-muted">{message}</p>
      <Link href="/admin/billing" className="inline-flex min-h-11 items-center rounded-xl bg-frz-ink px-4 text-sm font-medium text-frz-ink-contrast">
        Vezi abonamentul
      </Link>
    </section>
  );
}
