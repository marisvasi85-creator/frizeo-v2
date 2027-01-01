"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import BookingAccessPrompt from "./BookingAccessPrompt";
import type {
  BookingAccessMode,
  PublicAccessStatus,
} from "@/lib/barber-access/types";

type Props = {
  barber: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    bio: string | null;
    instagram_url: string | null;
  };
  salonName: string;
  bookingHref: string;
  accessMode: BookingAccessMode;
  reviewCount?: number;
  reviewAverage?: number | null;
  bookingEnabled?: boolean;
  marketplace?: boolean;
  specialties?: string[];
};

export default function PublicBarberCard({
  barber,
  salonName,
  bookingHref,
  accessMode,
  reviewCount = 0,
  reviewAverage = null,
  bookingEnabled = true,
  marketplace = false,
  specialties = [],
}: Props) {
  const [identifiedStatus, setIdentifiedStatus] =
    useState<PublicAccessStatus | null>(null);

  const available = accessMode === "open" || identifiedStatus === "approved";
  const pending = identifiedStatus === "pending";
  const bookingPath = marketplace ? `${bookingHref}#programare` : bookingHref;
  const portrait = barber.avatar_url ? (
    <Image src={barber.avatar_url} alt={marketplace ? "" : `${barber.display_name} — ${salonName}`}
      width={80} height={80} className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-20 sm:w-20" />
  ) : (
    <div aria-hidden className="h-16 w-16 shrink-0 rounded-full bg-frz-fog sm:h-20 sm:w-20" />
  );
  const statusLabel = !bookingEnabled ? "Programările online sunt dezactivate" : available
    ? "Disponibil"
    : pending
      ? "Cerere în așteptare"
      : accessMode === "approval_required"
        ? "Acces pe bază de aprobare"
        : "Închis pentru clienți noi";

  return (
    <article className="rounded-2xl border border-frz-line bg-frz-card p-4 transition hover:shadow-md sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          {marketplace ? (
            <Link href={bookingHref} aria-label={`Profilul lui ${barber.display_name || "frizer"}`} className="shrink-0">{portrait}</Link>
          ) : portrait}

          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold">
              {marketplace ? <Link href={bookingHref} className="hover:underline">{barber.display_name || "Frizer"}</Link> : barber.display_name}
            </h3>
            {marketplace && <p className="mt-1 break-words text-sm text-frz-muted">{specialties.join(" · ") || "Frizer"}</p>}
            {reviewCount > 0 && reviewAverage != null ? (
              <p className="mt-1 text-sm font-medium text-amber-600">
                ★ {reviewAverage.toFixed(1)} ·{" "}
                {marketplace ? (
                  <Link href={`${bookingHref}#recenzii-frizer`} className="inline-flex min-h-10 items-center text-frz-accent underline underline-offset-2"
                    aria-label={`Vezi evaluările pentru ${barber.display_name || "frizer"}`}>
                    {reviewCount} {reviewCount === 1 ? "evaluare" : "evaluări"}
                  </Link>
                ) : `${reviewCount} ${reviewCount === 1 ? "evaluare" : "evaluări"}`}
              </p>
            ) : marketplace ? <p className="mt-1 text-sm text-frz-muted">Încă nu are evaluări</p> : null}
            <span
              className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                available && bookingEnabled
                  ? "bg-frz-success-soft text-frz-success"
                  : pending
                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "bg-frz-fog text-frz-muted"
              }`}
            >
              {statusLabel}
            </span>

            {!marketplace && barber.bio && (
              <p className="mt-2 text-sm text-frz-muted">{barber.bio}</p>
            )}

            {accessMode === "approval_required" && !available && !pending && (
              <p className="mt-2 text-sm text-frz-muted">
                Acest profesionist acceptă clienți noi pe bază de solicitare.
              </p>
            )}

            {!marketplace && barber.instagram_url && (
              <a
                href={barber.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-sm text-frz-accent"
              >
                Instagram
              </a>
            )}
          </div>
        </div>

        <div className="shrink-0 sm:ml-auto">
          {!bookingEnabled ? (
            <Link href={bookingHref} className="font-medium underline">Vezi profilul</Link>
          ) : marketplace || accessMode === "open" ? (
            <Link
              href={bookingPath}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-frz-ink px-4 py-2 text-sm font-medium text-frz-ink-contrast sm:w-auto"
            >
              Alege
            </Link>
          ) : (
            <BookingAccessPrompt
              barberId={barber.id}
              mode={accessMode}
              presentation="modal"
              bookingHref={bookingPath}
              onStatusChange={setIdentifiedStatus}
            />
          )}
        </div>
      </div>
    </article>
  );
}
