import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPaymentQuotes } from "@/lib/payments/quotes";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const barberId = searchParams.get("barberId");

  if (!barberId) {
    return NextResponse.json({ services: [] });
  }

  const { data, error } = await supabaseAdmin
    .from("barber_services")
    .select(`
      id,
      name,
      display_name,
      duration,
      price,
      show_price,
      featured,
      active,
      sort_order
    `)
    .eq("barber_id", barberId)
    .eq("active", true)
    .is("deleted_at", null)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("SERVICES GET ERROR:", error);
    return NextResponse.json({ services: [] });
  }

  try {
    const quotes = new Map((await getPaymentQuotes(barberId)).map((item) => [item.service_id, item]));
    return NextResponse.json({
      services: (data ?? []).map((service) => {
        const quote = quotes.get(service.id);
        return quote ? { ...service, payment: {
          mode: quote.mode, version: quote.version, amountMinor: quote.amount_minor, ready: quote.ready,
        } } : service;
      }),
    });
  } catch {
    return NextResponse.json({ services: [], error: "Tarifele nu pot fi încărcate momentan." }, { status: 503 });
  }
}
