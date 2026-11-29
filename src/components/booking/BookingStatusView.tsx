"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BookingApiError, bookingApi, bookingMode, type BookingStatus, type CustomerBooking } from "@/lib/booking-api";
import { longDate } from "@/lib/dates";
import { brand } from "@/data/site";
import { Price } from "@/components/ui/Price";

/** What each status means for the guest. */
const STATUS: Record<BookingStatus, { label: string; tone: "wait" | "ok" | "bad"; note: string }> = {
  PENDING: { label: "Dates held", tone: "wait", note: "Your dates are held while you complete payment." },
  PAYMENT_INITIATED: { label: "Awaiting payment", tone: "wait", note: "Complete your payment to confirm the booking." },
  PAYMENT_VERIFICATION: { label: "Verifying payment", tone: "wait", note: "We're verifying your payment. This page updates automatically." },
  PAYMENT_FAILED: { label: "Payment unsuccessful", tone: "bad", note: "The payment didn't go through. You can try again while your hold lasts." },
  CONFIRMED: { label: "Confirmed", tone: "ok", note: "Your reservation is confirmed. We look forward to welcoming you." },
  CHECKED_IN: { label: "Checked in", tone: "ok", note: "Welcome to Elicris." },
  CHECKED_OUT: { label: "Stay complete", tone: "ok", note: "Thank you for staying with us." },
  EXPIRED: { label: "Hold expired", tone: "bad", note: "The hold ran out before payment. Please start a new booking." },
  CANCELLED: { label: "Cancelled", tone: "bad", note: "This booking has been cancelled." },
  REFUND_PENDING: { label: "Refund in progress", tone: "wait", note: "A refund is being processed. We'll email you when it's done." },
  REFUNDED: { label: "Refunded", tone: "ok", note: "Your refund has been processed." },
};

function useCountdown(until: string | null) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!until) return;
    const tick = () => setLeft(Math.max(0, new Date(until).getTime() - Date.now()));
    const id = setInterval(tick, 1000);
    const first = requestAnimationFrame(tick);
    return () => {
      clearInterval(id);
      cancelAnimationFrame(first);
    };
  }, [until]);
  if (left === null) return null;
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function BookingStatusView() {
  const [creds, setCreds] = useState<{ ref: string; token: string } | null>(null);
  const [booking, setBooking] = useState<CustomerBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reference + token live in the URL fragment (after #), never sent to servers.
  useEffect(() => {
    const read = () => {
      const p = new URLSearchParams(window.location.hash.slice(1));
      const ref = p.get("ref");
      const token = p.get("t");
      setCreds(ref && token ? { ref, token } : null);
      if (!ref || !token) setError("This booking link is incomplete. Please use the link from your email.");
    };
    const id = requestAnimationFrame(read);
    return () => cancelAnimationFrame(id);
  }, []);

  const load = useCallback(async () => {
    if (!creds || bookingMode !== "online") return;
    try {
      setBooking(await bookingApi.view(creds.ref, creds.token));
      setError(null);
    } catch (e) {
      setError((e as BookingApiError).message);
    }
  }, [creds]);

  useEffect(() => {
    const first = requestAnimationFrame(() => void load());
    // Keep refreshing while a payment is in flight.
    const waiting = booking && ["PAYMENT_INITIATED", "PAYMENT_VERIFICATION"].includes(booking.status);
    const id = waiting ? setInterval(load, 8000) : undefined;
    return () => {
      cancelAnimationFrame(first);
      if (id) clearInterval(id);
    };
  }, [load, booking]);

  const countdown = useCountdown(booking?.holdActive && booking.status !== "PAYMENT_VERIFICATION" ? booking.holdExpiresAt : null);

  async function release() {
    if (!creds) return;
    setBusy(true);
    try {
      await bookingApi.release(creds.ref, creds.token);
      await load();
    } catch (e) {
      setError((e as BookingApiError).message);
    } finally {
      setBusy(false);
    }
  }

  if (bookingMode !== "online") {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-36 pb-24 sm:px-10">
        <p className="eyebrow">Your booking</p>
        <h1 className="display mt-4 text-5xl">Online bookings open soon</h1>
        <p className="mt-6 text-ivory-dim">For now, our team confirms every booking on WhatsApp.</p>
        <Link href="/book" className="btn-primary mt-8">Start a booking request</Link>
      </div>
    );
  }

  const s = booking ? STATUS[booking.status] : null;
  const tone = s?.tone === "ok" ? "border-brass text-brass-light" : s?.tone === "bad" ? "border-cta/60 text-ivory" : "border-ivory/25 text-ivory-dim";

  return (
    <div className="mx-auto max-w-3xl px-5 pt-32 pb-24 sm:px-10 sm:pt-36">
      <p className="eyebrow">Your booking</p>
      {error && <p role="alert" className="mt-6 border border-cta/40 bg-cta/10 px-4 py-3 text-sm">{error}</p>}
      {!booking && !error && <p className="mt-6 text-stone">Loading your booking…</p>}

      {booking && s && (
        <>
          <h1 className="display mt-4 text-5xl sm:text-6xl">{booking.apartment.name}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <span className={`rounded-full border px-4 py-1.5 text-xs tracking-[0.2em] uppercase ${tone}`}>{s.label}</span>
            <span className="font-mono text-sm text-ivory-dim">{booking.confirmationNumber ?? booking.reference}</span>
          </div>
          <p className="mt-4 text-ivory-dim">{s.note}</p>
          {countdown && <p className="mt-2 text-sm text-brass-light">Hold expires in {countdown}</p>}

          <dl className="mt-10 grid gap-x-8 gap-y-4 border-t border-ivory/10 pt-8 text-sm sm:grid-cols-2">
            {[
              ["Guest", booking.guestName],
              ["Guests", String(booking.guests)],
              ["Check-in", `${longDate(booking.checkIn)} · from ${booking.checkInTime.slice(0, 5)}`],
              ["Check-out", `${longDate(booking.checkOut)} · by ${booking.checkOutTime.slice(0, 5)}`],
              ["Nights", String(booking.nights)],
              ["Booking reference", booking.reference],
            ].map(([k, v]) => (
              <div key={k} className="border-b border-ivory/10 pb-3">
                <dt className="eyebrow !text-[0.6rem] !text-stone">{k}</dt>
                <dd className="mt-1">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex items-baseline justify-between border border-ivory/10 p-6">
            <span className="eyebrow !text-ivory-dim">Total</span>
            <span className="font-serif text-4xl"><Price amount={booking.totalKobo / 100} /></span>
          </div>

          {booking.holdActive && ["PENDING", "PAYMENT_INITIATED", "PAYMENT_FAILED"].includes(booking.status) && (
            <div className="mt-8 border border-brass/40 p-6">
              <p className="font-serif text-2xl">Payment</p>
              {/* Phase 4: Paystack and bank-transfer options appear here. */}
              <p className="mt-2 text-sm text-ivory-dim">Online payment is being set up. Our team will contact you to complete payment.</p>
              <button type="button" onClick={release} disabled={busy} className="btn-line mt-6">
                {busy ? "Releasing…" : "Release these dates"}
              </button>
            </div>
          )}

          <p className="mt-10 text-xs text-stone">
            Questions? Call or WhatsApp {brand.phoneDisplay}. Keep this link private: it gives access to your booking.
          </p>
        </>
      )}
    </div>
  );
}
