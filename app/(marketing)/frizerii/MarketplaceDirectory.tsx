import Link from "next/link";
import JsonLd from "@/app/components/JsonLd";
import { getAppUrl } from "@/lib/app/getAppUrl";
import { publicBookingPath, publicSalonPath, stableBookingPath } from "@/lib/booking/publicBookingPath";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { DirectorySalon } from "@/lib/seo/directorySalons";
import DirectoryMap from "./DirectoryMap";

type SearchParams = Record<string, string | string[] | undefined>;
type TeamMember = { id: string; slug: string | null; display_name: string; review_average: number | null };
type Result = Pick<DirectorySalon, "id" | "name" | "slug" | "location_city" | "description" |
  "location_address_line" | "location_latitude" | "location_longitude" | "review_average" | "review_count"> & { team: TeamMember[] };

function term(value: SearchParams[string]) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export default async function MarketplaceDirectory({ search }: { search: SearchParams }) {
  const query = term(search.q);
  const city = term(search.city);
  const service = term(search.service);
  const minRating = Math.max(0, Math.min(5, Number(term(search.rating)) || 0));
  const page = Math.max(1, Math.min(500, Number.parseInt(term(search.page), 10) || 1));
  const { data, error } = await supabaseAdmin.rpc("frizeo3_marketplace", {
    p_query: query, p_city: city, p_service: service, p_rating: minRating, p_page: page,
  });
  const result = data as { salons: Result[]; total: number } | null;
  const salons = result?.salons ?? [];
  const total = result?.total ?? 0;
  const pages = Math.min(500, Math.ceil(total / 12));
  function pageHref(number: number) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (city) params.set("city", city);
    if (service) params.set("service", service);
    if (minRating) params.set("rating", String(minRating));
    if (number !== 1) params.set("page", String(number));
    return params.size ? `/frizerii?${params}` : "/frizerii";
  }
  const inputStyle = "mt-1 block w-full min-w-0 rounded-lg border border-frz-line bg-frz-bg p-2";
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ItemList",
        itemListElement: salons.map((salon, index) => ({
          "@type": "ListItem", position: (page - 1) * 12 + index + 1,
          name: salon.name, url: new URL(publicSalonPath(salon.slug), getAppUrl()).toString(),
        })),
      }} />
      <h1 className="text-3xl font-semibold">Găsește un salon sau un frizer</h1>
      <form method="get" action="/frizerii" className="grid gap-3 rounded-2xl border border-frz-line bg-frz-card p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label>Nume <input name="q" maxLength={100} defaultValue={query} className={inputStyle} placeholder="Salon sau frizer" /></label>
        <label>Localitate <input name="city" maxLength={100} defaultValue={city} className={inputStyle} /></label>
        <label>Serviciu <input name="service" maxLength={100} defaultValue={service} className={inputStyle} placeholder="De exemplu, tuns" /></label>
        <label>Ratingul salonului <select name="rating" defaultValue={String(minRating)} className={inputStyle}>
          <option value="0">Toate evaluările</option>
          <option value="3">Cel puțin 3</option>
          <option value="4">Cel puțin 4</option>
          <option value="4.5">Cel puțin 4,5</option>
          <option value="5">5 stele</option>
        </select></label>
        <button className="self-end rounded-lg bg-frz-ink px-4 py-2 text-frz-ink-contrast">Caută</button>
      </form>
      {error ? <p role="status">Căutarea este temporar indisponibilă.</p> : (
        <p>{total} {total === 1 ? "salon găsit" : "saloane găsite"}</p>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {salons.map((salon) => (
          <li key={salon.id} className="space-y-2 rounded-2xl border border-frz-line bg-frz-card p-4">
            <Link href={publicSalonPath(salon.slug)} className="text-xl font-semibold hover:underline">{salon.name}</Link>
            <p className="text-sm text-frz-muted">{salon.location_city}{salon.location_address_line && ` · ${salon.location_address_line}`}</p>
            {salon.review_average != null && <p className="text-sm text-amber-700">★ {salon.review_average.toFixed(1)} · {salon.review_count} {salon.review_count === 1 ? "recenzie a salonului" : "recenzii ale salonului"}</p>}
            {salon.description && <p className="line-clamp-2 text-sm">{salon.description}</p>}
            <ul className="flex flex-wrap gap-2">
              {salon.team.map((barber) => (
                <li key={barber.id}>
                  <Link className="inline-block rounded-full border border-frz-line px-3 py-1 text-sm hover:underline"
                    href={barber.slug ? publicBookingPath(salon.slug, barber.slug) : stableBookingPath(barber.id)}>
                    {barber.display_name}{barber.review_average != null && ` · ★ ${barber.review_average.toFixed(1)}`}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {pages > 1 && <nav aria-label="Paginarea directorului" className="flex flex-wrap items-center gap-4">
        {page > 1 && <Link className="underline" href={pageHref(page - 1)}>Pagina anterioară</Link>}
        {page <= pages ? <span>Pagina {page} din {pages}</span> : <Link className="underline" href={pageHref(1)}>Prima pagină</Link>}
        {page < pages && <Link className="underline" href={pageHref(page + 1)}>Pagina următoare</Link>}
      </nav>}
      {salons.length > 0 && <section className="space-y-3">
        <h2 className="text-xl font-semibold">Rezultatele pe hartă</h2>
        <DirectoryMap salons={salons} />
      </section>}
    </main>
  );
}
