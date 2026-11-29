"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SELECT_APARTMENT_EVENT, bookingQuery } from "@/lib/booking";
import { lines } from "@/lib/format";
import { apartments, booking, brand, whatsappLink } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";
import { Price } from "@/components/ui/Price";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-12" → Date at local midnight (avoids timezone shifts). */
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** "12–15 Dec", or "28 Dec – 2 Jan" across months. */
function dateRange(a: Date, b: Date) {
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()}–${b.getDate()} ${MONTHS[a.getMonth()]}`;
  }
  return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
}

const toInputDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * 9. BOOKING
 * No backend: the form builds a WhatsApp message, e.g.
 * "Hi, I'd like to book the 2-Bedroom from 12–15 Dec for 3 guests."
 */
export function Booking() {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(2);
  const [aptId, setAptId] = useState(apartments[1]?.id ?? apartments[0].id);
  const [today, setToday] = useState<string | undefined>();

  // Only known in the browser (the page itself is pre-rendered).
  useEffect(() => {
    const id = requestAnimationFrame(() => setToday(toInputDate(new Date())));
    return () => cancelAnimationFrame(id);
  }, []);

  // "Check availability" buttons elsewhere preselect the apartment here.
  useEffect(() => {
    const onSelect = (e: Event) => setAptId((e as CustomEvent<string>).detail);
    window.addEventListener(SELECT_APARTMENT_EVENT, onSelect);
    return () => window.removeEventListener(SELECT_APARTMENT_EVENT, onSelect);
  }, []);

  const apt = apartments.find((a) => a.id === aptId) ?? apartments[0];
  const nights =
    checkIn && checkOut ? Math.round((parse(checkOut).getTime() - parse(checkIn).getTime()) / 86_400_000) : 0;
  const datesInvalid = Boolean(checkIn && checkOut && nights <= 0);
  const tooManyGuests = guests > apt.sleeps;

  const message = useMemo(() => {
    const who = `for ${guests} guest${guests > 1 ? "s" : ""}`;
    if (checkIn && checkOut && nights > 0) {
      return `Hi, I'd like to book the ${apt.shortName} from ${dateRange(parse(checkIn), parse(checkOut))} ${who}.`;
    }
    if (checkIn) {
      const d = parse(checkIn);
      return `Hi, I'd like to book the ${apt.shortName} from ${d.getDate()} ${MONTHS[d.getMonth()]} ${who}.`;
    }
    return `Hi, I'd like to check availability for the ${apt.shortName} ${who}.`;
  }, [apt, checkIn, checkOut, guests, nights]);

  const field = "w-full border-b border-ivory/20 bg-transparent py-3 font-serif text-xl text-ivory outline-none transition-colors focus:border-brass";
  const label = "eyebrow !text-[0.6rem] !text-stone";

  return (
    <section id="book" aria-label={booking.eyebrow} className="relative overflow-hidden bg-espresso px-5 py-28 sm:px-10 md:py-40">
      <div className="absolute inset-0">
        <SafeImage src={booking.image} alt="" fill sizes="100vw" quality={60} className="object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-b from-espresso via-espresso/70 to-espresso" />
      </div>

      <div className="relative mx-auto max-w-6xl">
        <div className="grid gap-8 md:grid-cols-2 md:items-end">
          <div>
            <p className="eyebrow">{booking.eyebrow}</p>
            <h2 className="display mt-5 text-[14vw] sm:text-8xl">
              {lines(booking.title).map((l, i) => (
                <span key={i} className={`block ${i === 1 ? "italic text-brass-light" : ""}`}>
                  {l}
                </span>
              ))}
            </h2>
          </div>
          <p className="max-w-sm leading-relaxed text-ivory-dim md:justify-self-end">{booking.body}</p>
        </div>

        <form
          className="mt-14 grid gap-6 border border-ivory/10 bg-espresso/70 p-6 backdrop-blur-md sm:grid-cols-2 sm:p-10 lg:grid-cols-4"
          onSubmit={(e) => e.preventDefault()}
        >
          <label className="block">
            <span className={label}>Check-in</span>
            <input
              type="date"
              className={field}
              value={checkIn}
              min={today}
              onChange={(e) => {
                setCheckIn(e.target.value);
                if (checkOut && e.target.value >= checkOut) setCheckOut("");
              }}
            />
          </label>
          <label className="block">
            <span className={label}>Check-out</span>
            <input type="date" className={field} value={checkOut} min={checkIn || today} onChange={(e) => setCheckOut(e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>Guests</span>
            <select className={`${field} appearance-none`} value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
              {Array.from({ length: booking.maxGuests }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n} className="bg-espresso">
                  {n} guest{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Apartment</span>
            <select className={`${field} appearance-none`} value={aptId} onChange={(e) => setAptId(e.target.value)}>
              {apartments.map((a) => (
                <option key={a.id} value={a.id} className="bg-espresso">
                  {a.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-5 border-t border-ivory/10 pt-6 sm:col-span-2 md:flex-row md:items-center md:justify-between lg:col-span-4">
            <div className="text-sm text-ivory-dim" aria-live="polite">
              {datesInvalid ? (
                <span className="text-brass-light">Check-out must be after check-in.</span>
              ) : nights > 0 ? (
                <>
                  {nights} night{nights > 1 ? "s" : ""} · from{" "}
                  <Price amount={apt.priceFrom * nights} className="font-serif text-xl text-ivory" />
                </>
              ) : (
                <>
                  from <Price amount={apt.priceFrom} className="font-serif text-xl text-ivory" /> / night
                </>
              )}
              {tooManyGuests && !datesInvalid && (
                <span className="mt-1 block text-brass-light">
                  The {apt.shortName} sleeps {apt.sleeps}. We&apos;ll suggest a better fit.
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={whatsappLink(message)}
                target="_blank"
                rel="noreferrer"
                aria-disabled={datesInvalid}
                onClick={(e) => datesInvalid && e.preventDefault()}
                className={`btn-line ${datesInvalid ? "pointer-events-none opacity-40" : ""}`}
              >
                Ask on WhatsApp
              </a>
              <Link
                href={bookingQuery({ apartment: aptId, checkIn, checkOut, guests })}
                aria-disabled={datesInvalid}
                onClick={(e) => datesInvalid && e.preventDefault()}
                className={`btn-primary ${datesInvalid ? "pointer-events-none opacity-40" : ""}`}
              >
                Continue booking
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
          </div>
        </form>

        <p className="mt-6 text-center text-xs text-stone">
          Prefer to call? <a href={brand.phoneHref} className="text-ivory-dim underline-offset-4 hover:text-brass hover:underline">{brand.phoneDisplay}</a>
        </p>
      </div>
    </section>
  );
}
