"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apartments, bookingPage, bookingRules, brand, whatsappLink } from "@/data/site";
import { BookingApiError, bookingApi, bookingLink, bookingMode, type Availability } from "@/lib/booking-api";
import { addDays, dateRange, isIsoDate, nightsBetween, shortDate, todayIso } from "@/lib/dates";
import { lines } from "@/lib/format";
import { SafeImage } from "@/components/ui/SafeImage";
import { Price } from "@/components/ui/Price";
import { DateRangePicker } from "./DateRangePicker";
import { BookingSummary } from "./BookingSummary";

type Step = 0 | 1 | 2 | 3 | 4; // apartment, dates, details, summary, sent (request mode)
type Details = { fullName: string; email: string; phone: string; specialRequests: string };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
const PHONE = /^\+?[0-9\s()-]{7,20}$/;

function validateDetails(d: Details) {
  const errors: Partial<Record<keyof Details, string>> = {};
  if (d.fullName.trim().length < 2) errors.fullName = "Please enter your full name.";
  if (!EMAIL.test(d.email.trim())) errors.email = "Please enter a valid email address.";
  if (!PHONE.test(d.phone.trim())) errors.phone = "Please enter a phone number we can reach you on.";
  if (d.specialRequests.length > 1000) errors.specialRequests = "Please keep this under 1,000 characters.";
  return errors;
}

/**
 * The booking flow: Apartment → Dates & guests → Your details → Summary.
 * In "request" mode it finishes with a WhatsApp booking request; in
 * "online" mode it places a real hold through the booking API.
 */
export function BookingFlow() {
  const params = useSearchParams();
  const router = useRouter();

  // Today is only known in the browser (the page is pre-rendered).
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => setToday(todayIso()));
    return () => cancelAnimationFrame(id);
  }, []);

  const initialApt = apartments.find((a) => a.id === params.get("apartment"))?.id ?? null;
  const [step, setStep] = useState<Step>(initialApt ? 1 : 0);
  const [aptId, setAptId] = useState<string | null>(initialApt);
  const [checkIn, setCheckIn] = useState<string | null>(isIsoDate(params.get("checkIn")) ? params.get("checkIn") : null);
  const [checkOut, setCheckOut] = useState<string | null>(isIsoDate(params.get("checkOut")) ? params.get("checkOut") : null);
  const [guests, setGuests] = useState(Math.min(Math.max(Number(params.get("guests")) || 2, 1), bookingRules.maxGuestsPerRequest));
  const [details, setDetails] = useState<Details>({ fullName: "", email: "", phone: "", specialRequests: "" });
  const [touched, setTouched] = useState(false);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const apt = apartments.find((a) => a.id === aptId) ?? null;
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const maxGuests = bookingRules.capacitiesConfirmed && apt ? apt.sleeps : bookingRules.maxGuestsPerRequest;
  const liveCategory = availability?.categories.find((c) => c.slug === aptId) ?? null;
  const nightlyNaira = liveCategory ? liveCategory.nightlyRateKobo / 100 : apt?.priceFrom ?? 0;
  const totalNaira = nights > 0 ? (liveCategory ? liveCategory.totalKobo / 100 : nightlyNaira * nights) : null;

  const datesValid = Boolean(checkIn && checkOut && nights >= 1 && nights <= bookingRules.maxNights);
  const detailErrors = useMemo(() => validateDetails(details), [details]);

  // Online mode: check live availability whenever the stay changes.
  useEffect(() => {
    if (bookingMode !== "online" || !datesValid || !checkIn || !checkOut) return;
    let cancelled = false;
    const id = requestAnimationFrame(() => {
      setChecking(true);
      setError(null);
    });
    bookingApi
      .availability(checkIn, checkOut, guests)
      .then((a) => !cancelled && setAvailability(a))
      .catch((e: BookingApiError) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setChecking(false));
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [checkIn, checkOut, guests, datesValid]);

  const unavailable = bookingMode === "online" && liveCategory !== null && !liveCategory.available;
  const canContinueDates = datesValid && !checking && !unavailable && (bookingMode === "request" || liveCategory !== null);

  const go = (s: Step) => {
    setError(null);
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const requestMessage = () => {
    if (!apt || !checkIn || !checkOut) return "";
    return [
      `Hi Elicris, I'd like to book the ${apt.name} from ${dateRange(checkIn, checkOut)} (${nights} night${nights > 1 ? "s" : ""}) for ${guests} guest${guests > 1 ? "s" : ""}.`,
      `Name: ${details.fullName.trim()}`,
      `Phone: ${details.phone.trim()}`,
      `Email: ${details.email.trim()}`,
      details.specialRequests.trim() && `Special requests: ${details.specialRequests.trim()}`,
      totalNaira !== null && `Estimated total: ₦${totalNaira.toLocaleString("en-NG")}`,
    ].filter(Boolean).join("\n");
  };

  async function placeHold() {
    if (!apt || !checkIn || !checkOut) return;
    setSubmitting(true);
    setError(null);
    try {
      const hold = await bookingApi.createHold({
        category: apt.id, checkIn, checkOut, guests,
        fullName: details.fullName.trim(), email: details.email.trim(), phone: details.phone.trim(),
        specialRequests: details.specialRequests.trim() || undefined,
      });
      router.push(bookingLink(hold.reference, hold.accessToken));
    } catch (e) {
      const err = e as BookingApiError;
      setError(err.message);
      if (err.code === "not_available" || err.code === "invalid_dates") setStep(1);
    } finally {
      setSubmitting(false);
    }
  }

  const minDate = today ?? "2000-01-01";
  const maxDate = today ? addDays(today, bookingRules.maxAdvanceDays) : "2100-01-01";

  return (
    <div className="mx-auto max-w-6xl px-5 pt-28 pb-24 sm:px-10 sm:pt-36">
      <header className="max-w-2xl">
        <p className="eyebrow">{bookingPage.eyebrow}</p>
        <h1 className="display mt-5 text-[14vw] sm:text-7xl">
          {lines(bookingPage.title).map((l, i) => (
            <span key={i} className={`block ${i === 1 ? "italic text-brass-light" : ""}`}>{l}</span>
          ))}
        </h1>
        <p className="mt-5 text-ivory-dim">{bookingPage.intro}</p>
      </header>

      {/* Progress */}
      {step < 4 && (
        <ol className="mt-12 grid grid-cols-4 gap-2" aria-label="Booking steps">
          {bookingPage.steps.map((label, i) => {
            const reachable = i < step || (i === 1 && apt) || (i === 2 && apt && canContinueDates);
            return (
              <li key={label}>
                <button
                  type="button"
                  disabled={!reachable || i === step}
                  onClick={() => go(i as Step)}
                  aria-current={i === step ? "step" : undefined}
                  className="group w-full text-left disabled:cursor-default"
                >
                  <span className={`block h-px transition-colors duration-500 ${i <= step ? "bg-brass" : "bg-ivory/15"}`} />
                  <span className={`mt-3 block text-[0.6rem] tracking-[0.2em] uppercase sm:text-[0.65rem] ${i === step ? "text-ivory" : "text-stone"}`}>
                    <span className="text-brass">0{i + 1}</span> <span className="hidden sm:inline">{label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {bookingMode === "request" && step < 4 && (
        <p className="mt-8 border-l border-brass/60 pl-4 text-sm leading-relaxed text-ivory-dim">{bookingPage.requestModeNote}</p>
      )}

      {error && (
        <p role="alert" className="mt-8 border border-cta/40 bg-cta/10 px-4 py-3 text-sm text-ivory">
          {error}
        </p>
      )}

      <div className={`mt-10 grid gap-10 lg:items-start ${step < 4 && apt && step > 0 ? "lg:grid-cols-[1fr_380px]" : ""}`}>
        <div key={step} className="animate-[step-in_0.7s_cubic-bezier(0.22,1,0.36,1)_both]">
          {/* STEP 1: apartment */}
          {step === 0 && (
            <section aria-labelledby="s1">
              <h2 id="s1" className="font-serif text-3xl">Choose your apartment</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {apartments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setAptId(a.id);
                      go(1);
                    }}
                    aria-pressed={aptId === a.id}
                    className={`group overflow-hidden border text-left transition-colors duration-500 ${aptId === a.id ? "border-brass" : "border-ivory/10 hover:border-brass/50"}`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <SafeImage src={a.image} alt={a.name} fill sizes="(min-width:1280px) 25vw, (min-width:640px) 45vw, 90vw" className="object-cover transition-transform duration-[1400ms] group-hover:scale-105" />
                    </div>
                    <div className="p-5">
                      <p className="font-serif text-2xl">{a.name}</p>
                      <p className="mt-1 text-xs text-stone">{a.tagline}</p>
                      <p className="mt-4 text-sm text-ivory-dim">
                        <Price amount={a.priceFrom} className="font-serif text-xl text-ivory" /> / night
                      </p>
                      <p className="mt-2 text-xs text-stone">
                        {bookingRules.capacitiesConfirmed ? `Sleeps up to ${a.sleeps}` : "Guest capacity being confirmed"}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* STEP 2: dates & guests */}
          {step === 1 && apt && (
            <section aria-labelledby="s2">
              <h2 id="s2" className="font-serif text-3xl">When are you coming?</h2>
              <div className="mt-6 border border-ivory/10 p-4 sm:p-6">
                {today && (
                  <DateRangePicker
                    checkIn={checkIn}
                    checkOut={checkOut}
                    minDate={minDate}
                    maxDate={maxDate}
                    onChange={(a, b) => {
                      setCheckIn(a);
                      setCheckOut(b);
                      setAvailability(null);
                    }}
                  />
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
                <label className="block">
                  <span className="eyebrow !text-[0.6rem] !text-stone">Guests</span>
                  <div className="mt-2 flex items-center gap-4">
                    <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label="Fewer guests" className="h-10 w-10 rounded-full border border-ivory/20 hover:border-brass disabled:opacity-30">−</button>
                    <span className="w-6 text-center font-serif text-2xl tabular-nums" aria-live="polite">{guests}</span>
                    <button type="button" onClick={() => setGuests((g) => Math.min(maxGuests, g + 1))} disabled={guests >= maxGuests} aria-label="More guests" className="h-10 w-10 rounded-full border border-ivory/20 hover:border-brass disabled:opacity-30">+</button>
                  </div>
                </label>
                <div className="text-sm text-ivory-dim" aria-live="polite">
                  {!checkIn || !checkOut ? (
                    "Select your dates above."
                  ) : nights > bookingRules.maxNights ? (
                    <span className="text-brass-light">Stays are limited to {bookingRules.maxNights} nights online.</span>
                  ) : bookingMode === "online" ? (
                    checking ? "Checking availability…"
                      : unavailable ? <span className="text-brass-light">{liveCategory?.fitsGuests === false ? `The ${apt.name} doesn't fit ${guests} guests.` : `The ${apt.name} is fully booked for these dates.`}</span>
                      : liveCategory ? <span className="text-ivory">✓ Available · {shortDate(checkIn)} → {shortDate(checkOut)}</span> : null
                  ) : (
                    <span>{shortDate(checkIn)} → {shortDate(checkOut)} · {nights} night{nights > 1 ? "s" : ""}. We&apos;ll confirm availability.</span>
                  )}
                </div>
              </div>

              {unavailable && availability && (
                <div className="mt-6">
                  <p className="text-sm text-stone">Available for these dates:</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {availability.categories.filter((c) => c.available).map((c) => (
                      <button key={c.slug} type="button" onClick={() => setAptId(c.slug)} className="btn-line !py-2.5">
                        {c.name}
                      </button>
                    ))}
                    {!availability.categories.some((c) => c.available) && <p className="text-sm">Nothing is free on these dates. Please try others.</p>}
                  </div>
                </div>
              )}

              {!bookingRules.capacitiesConfirmed && (
                <p className="mt-4 text-xs text-stone">Guest limits for each apartment are being confirmed; we&apos;ll let you know if your group needs a larger apartment.</p>
              )}

              <div className="mt-10 flex justify-between gap-4">
                <button type="button" className="btn-line" onClick={() => go(0)}>Back</button>
                <button type="button" className="btn-primary disabled:pointer-events-none disabled:opacity-40" disabled={!canContinueDates} onClick={() => go(2)}>Continue</button>
              </div>
            </section>
          )}

          {/* STEP 3: details */}
          {step === 2 && (
            <section aria-labelledby="s3">
              <h2 id="s3" className="font-serif text-3xl">Your details</h2>
              <p className="mt-2 text-sm text-stone">We only use these to manage your booking.</p>
              <form
                className="mt-8 grid gap-6 sm:grid-cols-2"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  setTouched(true);
                  if (Object.keys(detailErrors).length === 0) go(3);
                }}
              >
                {([
                  ["fullName", "Full name", "text", "name"],
                  ["email", "Email", "email", "email"],
                  ["phone", "Phone / WhatsApp", "tel", "tel"],
                ] as const).map(([key, label, type, auto]) => (
                  <label key={key} className={`block ${key === "fullName" ? "sm:col-span-2" : ""}`}>
                    <span className="eyebrow !text-[0.6rem] !text-stone">{label}</span>
                    <input
                      type={type}
                      autoComplete={auto}
                      value={details[key]}
                      onChange={(e) => setDetails((d) => ({ ...d, [key]: e.target.value }))}
                      aria-invalid={touched && Boolean(detailErrors[key])}
                      className="mt-1 w-full border-b border-ivory/20 bg-transparent py-3 font-serif text-xl outline-none transition-colors focus:border-brass"
                    />
                    {touched && detailErrors[key] && <span className="mt-1 block text-xs text-brass-light">{detailErrors[key]}</span>}
                  </label>
                ))}
                <label className="block sm:col-span-2">
                  <span className="eyebrow !text-[0.6rem] !text-stone">Special requests (optional)</span>
                  <textarea
                    rows={3}
                    value={details.specialRequests}
                    onChange={(e) => setDetails((d) => ({ ...d, specialRequests: e.target.value }))}
                    placeholder="Airport pickup, early check-in, a cot…"
                    className="mt-1 w-full resize-none border-b border-ivory/20 bg-transparent py-3 outline-none transition-colors placeholder:text-ivory/25 focus:border-brass"
                  />
                  {touched && detailErrors.specialRequests && <span className="mt-1 block text-xs text-brass-light">{detailErrors.specialRequests}</span>}
                </label>
                <div className="flex justify-between gap-4 sm:col-span-2">
                  <button type="button" className="btn-line" onClick={() => go(1)}>Back</button>
                  <button type="submit" className="btn-primary">Review booking</button>
                </div>
              </form>
            </section>
          )}

          {/* STEP 4: summary */}
          {step === 3 && apt && (
            <section aria-labelledby="s4">
              <h2 id="s4" className="font-serif text-3xl">Check everything</h2>
              <dl className="mt-6 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
                {[
                  ["Guest", details.fullName],
                  ["Email", details.email],
                  ["Phone", details.phone],
                  ["Special requests", details.specialRequests || "None"],
                ].map(([k, v]) => (
                  <div key={k} className="border-b border-ivory/10 pb-3">
                    <dt className="eyebrow !text-[0.6rem] !text-stone">{k}</dt>
                    <dd className="mt-1 break-words">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-8 lg:hidden">
                <BookingSummary apartmentName={apt.name} checkIn={checkIn} checkOut={checkOut} nights={nights} guests={guests} nightlyNaira={nightlyNaira} totalNaira={totalNaira} />
              </div>

              <div className="mt-10 flex flex-wrap justify-between gap-4">
                <button type="button" className="btn-line" onClick={() => go(2)}>Edit details</button>
                {bookingMode === "online" ? (
                  <button type="button" className="btn-primary" disabled={submitting} onClick={placeHold}>
                    {submitting ? "Holding your dates…" : "Hold these dates"}
                  </button>
                ) : (
                  <a className="btn-primary" href={whatsappLink(requestMessage())} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => go(4), 300)}>
                    Send booking request
                  </a>
                )}
              </div>
              {bookingMode === "online" && (
                <p className="mt-4 text-xs text-stone">We&apos;ll hold the apartment for you while you pay. Your booking is confirmed only after payment is verified.</p>
              )}
            </section>
          )}

          {/* Request sent (request mode) */}
          {step === 4 && apt && (
            <section aria-labelledby="s5" className="max-w-xl">
              <p className="eyebrow">Almost there</p>
              <h2 id="s5" className="display mt-4 text-5xl">Your request is ready on WhatsApp</h2>
              <p className="mt-6 leading-relaxed text-ivory-dim">
                Press send in WhatsApp and our team will confirm availability and payment details for your stay at the {apt.name}, usually within minutes.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a className="btn-primary" href={whatsappLink(requestMessage())} target="_blank" rel="noreferrer">Open WhatsApp again</a>
                <a className="btn-line" href={brand.phoneHref}>Call {brand.phoneDisplay}</a>
              </div>
            </section>
          )}
        </div>

        {/* Sticky summary (desktop) */}
        {step < 4 && step > 0 && apt && (
          <aside className="hidden lg:sticky lg:top-28 lg:block">
            <div className="relative mb-4 aspect-[16/10] overflow-hidden">
              <SafeImage src={apt.image} alt="" fill sizes="380px" className="object-cover" />
            </div>
            <BookingSummary apartmentName={apt.name} checkIn={checkIn} checkOut={checkOut} nights={nights} guests={guests} nightlyNaira={nightlyNaira} totalNaira={totalNaira} />
          </aside>
        )}
      </div>
    </div>
  );
}
