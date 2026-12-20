import { supabaseAdmin } from "@/lib/supabase/admin";

export default async function ProfileServices({ barbers }: { barbers: string[] }) {
  if (!barbers.length) return null;
  const { data: rows } = await supabaseAdmin.from("barber_services")
    .select("name, display_name, price, duration").in("barber_id", barbers)
    .eq("active", true).is("deleted_at", null).order("name").limit(100);
  const services = new Map((rows ?? []).map((row) => {
    const name = row.display_name || row.name;
    return [JSON.stringify([name, row.price, row.duration]), { ...row, name }] as const;
  }));
  if (services.size === 0) return null;
  return (
    <div className="rounded-2xl border border-frz-line bg-frz-card p-5">
      <h2 className="text-xl font-semibold">Servicii și tarife</h2>
      <ul className="mt-3 divide-y divide-frz-line">
        {[...services].map(([key, item]) => (
          <li key={key} className="flex items-center justify-between gap-3 py-2">
            <span>{item.name}{item.duration ? ` · ${item.duration} min` : ""}</span>
            <span className="shrink-0">{Number(item.price).toLocaleString("ro-RO")} lei</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
