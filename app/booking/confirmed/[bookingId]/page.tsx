import {pilot,demoTenant} from "@/lib/whatsapp/meta";
import type { Metadata } from "next";
import BookingConfirmedClient from "./BookingConfirmedClient";
import { createPageMetadata } from "@/lib/site/pageMetadata";
import { notFound, redirect } from "next/navigation";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { isPaymentUuid, paymentForBooking, paymentPath } from "@/lib/payments/bookingPayments";
import { formatPaymentAmount } from "@/lib/payments/display";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Props = {
  params: Promise<{
    bookingId: string;
  }>;
  searchParams: Promise<{
    t?: string;
    rescheduled?: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { bookingId } = await params;
  const path = `/booking/confirmed/${bookingId}`;

  return createPageMetadata({
    title: "Programare confirmată",
    description: "Detaliile programării tale.",
    path,
    noIndex: true,
    pwa: {
      startUrl: path,
      variant: "booking",
    },
  });
}

export default async function Page({ params, searchParams }: Props) {
  const { bookingId } = await params;
  const { t } = await searchParams;

  let wa=false;
  if(pilot() && t && isPaymentUuid(bookingId)){
    const {data:b}=await supabaseAdmin.from("bookings").select("tenant_id").eq("id",bookingId).eq("cancel_token",t).eq("client_name","Frizeo QA").maybeSingle();
    if(b?.tenant_id===demoTenant)wa=!!(await supabaseAdmin.from("tenants").select("id").eq("id",b.tenant_id).eq("slug","demo-barber-salon").maybeSingle()).data;
  }
  if (isIsolatedStaging() && isPaymentUuid(bookingId)) {
    const payment = await paymentForBooking(bookingId);
    if (payment) {
      const { data: booking } = await supabaseAdmin.from("bookings").select("status,cancel_token")
        .eq("id", bookingId).eq("tenant_id", payment.tenant_id).maybeSingle();
      if (!booking || !t || t !== booking.cancel_token) notFound();
      if (payment.status !== "paid" || !["confirmed", "completed"].includes(booking.status)) redirect(paymentPath(payment.public_token));
      return <BookingConfirmedClient wa={wa} bookingId={bookingId} cancelToken={t} paidAmount={formatPaymentAmount(payment.amount_minor)} />;
    }
  }
  return (
    <BookingConfirmedClient wa={wa} bookingId={bookingId} cancelToken={t ?? null} />
  );
}
