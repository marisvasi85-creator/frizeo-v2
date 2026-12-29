"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AdminCard from "@/app/admin/components/AdminCard";
import EmptyState from "@/app/admin/components/EmptyState";
import { formatReviewDate } from "@/lib/reviews/eligibility";
import {
  countSince,
  inviteConversionRate,
  ratingDistribution,
} from "@/lib/reviews/invitePolicy";
import type {
  SalonReviewAdminItem,
  SalonReviewSummary,
} from "@/lib/reviews/salonReviews";
import ReviewModerationForms from "./ReviewModerationForms";
import ReviewSettingsForm from "./ReviewSettingsForm";
import type { ReviewSettingsSnapshot } from "@/lib/reviews/invitePolicy";

export type ReviewInviteItem = {
  id: string;
  bookingId: string;
  clientName: string;
  date: string;
  emailStatus: string;
  emailChannel: string | null;
  attemptCount: number;
  sentAt: string | null;
  lastError: string | null;
  linkCopiedAt: string | null;
  whatsappPreparedAt: string | null;
};

type Section = "public" | "unanswered" | "reported" | "hidden" | "invites";

function Stars({ rating }: { rating: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="text-amber-500" aria-label={`${filled} din 5`}>
      {"★".repeat(filled)}
      <span className="text-frz-line">{"★".repeat(Math.max(0, 5 - filled))}</span>
    </span>
  );
}

function ReviewCard({
  review,
  note,
}: {
  review: SalonReviewAdminItem;
  note?: string;
}) {
  return (
    <article className="rounded-2xl border border-frz-line bg-frz-card p-4 md:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Stars rating={review.rating} />
            <span className="font-semibold text-frz-ink break-words">
              {review.authorName}
            </span>
          </div>
          <p className="text-sm text-frz-muted mt-1">
            {formatReviewDate(review.createdAt)}
            {review.barberName ? ` · ${review.barberName}` : ""}
          </p>
        </div>
        <p className="text-sm font-medium text-frz-ink">{review.rating}/5</p>
      </div>
      {review.comment ? (
        <p className="text-sm text-frz-ink mt-3 whitespace-pre-wrap break-words">
          {review.comment}
        </p>
      ) : (
        <p className="text-sm text-frz-muted mt-3">Fără comentariu</p>
      )}
      {note ? <p className="text-xs text-amber-800 mt-3">{note}</p> : null}
      <ReviewModerationForms
        reviewId={review.id}
        reply={review.ownerReply}
        reportStatus={review.reportStatus}
      />
    </article>
  );
}

function hiddenNote(review: SalonReviewAdminItem): string {
  if (review.reportStatus === "hidden") {
    return "Nu apare pe pagina publică: a fost ascunsă după raportare. Recenzia rămâne salvată.";
  }
  if (review.hiddenReason === "replaced") {
    return "Păstrată în istoric. Recenzia activă a acestui client este alta.";
  }
  if (review.hiddenReason === "cancelled") {
    return "Nu apare pe pagina publică: programarea a fost anulată.";
  }
  if (review.hiddenReason === "ineligible") {
    return "Nu apare pe pagina publică: programarea nu este o vizită încheiată.";
  }
  if (review.hiddenReason === "unlinked") {
    return "Nu apare pe pagina publică: programarea nu aparține acestui salon.";
  }
  return "Nu apare pe pagina publică: recenzia nu este aprobată.";
}

const PAGE = 10;

export default function SalonReviewsDashboard({
  summary,
  visible,
  hidden,
  invites,
  sentInvites,
  reviewedAfterInvite,
  settings,
  settingsReady,
  salonPath,
}: {
  summary: SalonReviewSummary;
  visible: SalonReviewAdminItem[];
  hidden: SalonReviewAdminItem[];
  invites: ReviewInviteItem[] | null;
  sentInvites: number | null;
  reviewedAfterInvite: number | null;
  settings: ReviewSettingsSnapshot;
  settingsReady: boolean;
  salonPath: string | null;
}) {
  const [section, setSection] = useState<Section>("public");
  const [query, setQuery] = useState("");
  const [rating, setRating] = useState("all");
  const [barber, setBarber] = useState("all");
  const [period, setPeriod] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [openedAt] = useState(() => Date.now());

  const barbers = useMemo(
    () =>
      [...new Set(visible.map((review) => review.barberName).filter(Boolean))] as string[],
    [visible],
  );
  const distribution = ratingDistribution(visible.map((review) => review.rating));
  const recent = countSince(
    visible.map((review) => review.createdAt),
    new Date(),
    30,
  );
  const unanswered = visible.filter((review) => !review.ownerReply).length;
  const conversion =
    sentInvites == null || reviewedAfterInvite == null
      ? null
      : inviteConversionRate(sentInvites, reviewedAfterInvite);

  const filtered = useMemo(() => {
    const now = openedAt;
    const source =
      section === "unanswered"
        ? visible.filter((review) => !review.ownerReply)
        : section === "reported"
          ? [...visible, ...hidden].filter(
              (review) => review.reportStatus === "open" || review.reportStatus === "hidden",
            )
          : section === "hidden"
            ? hidden
            : visible;
    const needle = query.trim().toLowerCase();
    const rows = source.filter((review) => {
      if (rating !== "all" && review.rating !== Number(rating)) return false;
      if (barber !== "all" && review.barberName !== barber) return false;
      if (period !== "all") {
        const age = now - new Date(review.createdAt).getTime();
        const days = period === "30" ? 30 : 90;
        if (!Number.isFinite(age) || age > days * 24 * 60 * 60 * 1000) return false;
      }
      if (!needle) return true;
      return (
        review.authorName.toLowerCase().includes(needle) ||
        (review.comment ?? "").toLowerCase().includes(needle)
      );
    });
    rows.sort((a, b) =>
      sort === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt),
    );
    return rows;
  }, [section, visible, hidden, query, rating, barber, period, sort, openedAt]);

  const shown = filtered.slice(0, page * PAGE);

  return (
    <div className="space-y-6 min-w-0">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminCard padding="sm">
          <div className="text-frz-ink/60 text-sm">Rating mediu</div>
          <div className="text-2xl font-semibold mt-1">
            {summary.average == null ? "—" : summary.average.toFixed(1)}
          </div>
        </AdminCard>
        <AdminCard padding="sm">
          <div className="text-frz-ink/60 text-sm">Recenzii publice</div>
          <div className="text-2xl font-semibold mt-1">{summary.count}</div>
        </AdminCard>
        <AdminCard padding="sm">
          <div className="text-frz-ink/60 text-sm">Ultimele 30 de zile</div>
          <div className="text-2xl font-semibold mt-1">{recent}</div>
        </AdminCard>
        <AdminCard padding="sm">
          <div className="text-frz-ink/60 text-sm">Fără răspuns</div>
          <div className="text-2xl font-semibold mt-1">{unanswered}</div>
        </AdminCard>
        <AdminCard padding="sm">
          <div className="text-frz-ink/60 text-sm">Solicitări trimise</div>
          <div className="text-2xl font-semibold mt-1">
            {sentInvites == null ? "—" : sentInvites}
          </div>
        </AdminCard>
        <AdminCard padding="sm">
          <div className="text-frz-ink/60 text-sm">Conversie solicitări</div>
          <div className="text-2xl font-semibold mt-1">
            {conversion == null ? "—" : `${conversion}%`}
          </div>
        </AdminCard>
      </div>

      <AdminCard padding="sm">
        <p className="text-sm text-frz-ink/60 mb-2">Distribuție</p>
        <ul className="grid grid-cols-5 gap-2 text-sm">
          {([5, 4, 3, 2, 1] as const).map((star) => (
            <li key={star}>
              <span className="text-amber-500">{star}★</span> {distribution[star]}
            </li>
          ))}
        </ul>
      </AdminCard>

      <ReviewSettingsForm settings={settings} unavailable={!settingsReady} />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["public", "Publice"],
            ["unanswered", "Fără răspuns"],
            ["reported", "Raportate"],
            ["hidden", "Ascunse"],
            ["invites", "Solicitări"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSection(id);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1 text-sm border ${
              section === id
                ? "bg-frz-ink text-frz-ink-contrast border-frz-ink"
                : "border-frz-line"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {section !== "invites" ? (
        <div className="grid gap-3 md:grid-cols-4">
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Caută nume sau text"
            className="rounded-xl border border-frz-line bg-frz-card px-3 py-2 text-sm"
          />
          <select
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            className="rounded-xl border border-frz-line bg-frz-card px-3 py-2 text-sm"
          >
            <option value="all">Toate notele</option>
            {[5, 4, 3, 2, 1].map((star) => (
              <option key={star} value={star}>
                {star} stele
              </option>
            ))}
          </select>
          <select
            value={barber}
            onChange={(event) => setBarber(event.target.value)}
            className="rounded-xl border border-frz-line bg-frz-card px-3 py-2 text-sm"
          >
            <option value="all">Toți frizerii</option>
            {barbers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="rounded-xl border border-frz-line bg-frz-card px-3 py-2 text-sm"
          >
            <option value="all">Toată perioada</option>
            <option value="30">Ultimele 30 de zile</option>
            <option value="90">Ultimele 90 de zile</option>
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as "newest" | "oldest")}
            className="rounded-xl border border-frz-line bg-frz-card px-3 py-2 text-sm"
          >
            <option value="newest">Cele mai noi</option>
            <option value="oldest">Cele mai vechi</option>
          </select>
        </div>
      ) : null}

      {visible.length === 0 && section === "public" ? (
        <EmptyState>
          <p>
            Salonul tău nu are încă recenzii. Solicită o recenzie clienților
            care au avut deja o programare.
          </p>
          <p className="mt-3 flex flex-wrap gap-3 text-sm">
            <Link className="underline" href="/admin/bookings">
              Vezi programările eligibile
            </Link>
            <a className="underline" href="#recenzii">
              Configurează solicitările automate
            </a>
            {salonPath ? (
              <Link className="underline" href={salonPath}>
                Vezi pagina publică
              </Link>
            ) : null}
          </p>
        </EmptyState>
      ) : section === "invites" ? (
        invites == null ? (
          <EmptyState>Solicitările nu sunt active încă.</EmptyState>
        ) : invites.length === 0 ? (
          <EmptyState>Nu există solicitări înregistrate.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {invites.map((invite) => (
              <li key={invite.id} className="rounded-2xl border border-frz-line p-4 text-sm">
                <p className="font-medium">{invite.clientName}</p>
                <p className="text-frz-muted">
                  {invite.date} · email: {invite.emailStatus}
                  {invite.emailChannel ? ` (${invite.emailChannel})` : ""}
                  {invite.attemptCount ? ` · încercări ${invite.attemptCount}` : ""}
                </p>
                {invite.whatsappPreparedAt ? (
                  <p className="text-frz-muted">
                    WhatsApp a fost deschis de personal. Nu confirmă trimiterea.
                  </p>
                ) : null}
                {invite.linkCopiedAt ? (
                  <p className="text-frz-muted">Linkul a fost copiat de personal.</p>
                ) : null}
              </li>
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
        <EmptyState>Nicio recenzie pentru filtrele alese.</EmptyState>
      ) : (
        <div className="space-y-3">
          {shown.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              note={section === "hidden" || section === "reported" ? hiddenNote(review) : undefined}
            />
          ))}
          {shown.length < filtered.length ? (
            <button
              type="button"
              className="text-sm underline"
              onClick={() => setPage((current) => current + 1)}
            >
              Vezi mai multe
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
