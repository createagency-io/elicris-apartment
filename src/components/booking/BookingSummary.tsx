import { Price } from "@/components/ui/Price";
import { longDate } from "@/lib/dates";
import { bookingRules } from "@/data/site";

export type SummaryProps = {
  apartmentName: string;
  checkIn: string | null;
  checkOut: string | null;
  nights: number;
  guests: number;
  nightlyNaira: number;
  totalNaira: number | null;
  compact?: boolean;
};

/** The booking summary card (sticky sidebar on desktop, review step on phones). */
export function BookingSummary({ apartmentName, checkIn, checkOut, nights, guests, nightlyNaira, totalNaira, compact }: SummaryProps) {
  const row = "flex items-baseline justify-between gap-4 py-3 border-b border-ivory/10 text-sm";
  return (
    <div className="border border-ivory/10 bg-espresso-2/80 p-6 backdrop-blur sm:p-8">
      <p className="eyebrow">Your stay</p>
      <p className="mt-3 font-serif text-3xl leading-tight">{apartmentName}</p>

      <dl className="mt-5">
        <div className={row}>
          <dt className="text-stone">Check-in</dt>
          <dd className="text-right">
            {checkIn ? longDate(checkIn) : "—"}
            {checkIn && bookingRules.checkInTime && <span className="block text-xs text-stone">from {bookingRules.checkInTime}</span>}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-stone">Check-out</dt>
          <dd className="text-right">
            {checkOut ? longDate(checkOut) : "—"}
            {checkOut && bookingRules.checkOutTime && <span className="block text-xs text-stone">by {bookingRules.checkOutTime}</span>}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-stone">Guests</dt>
          <dd>{guests}</dd>
        </div>
        <div className={row}>
          <dt className="text-stone">
            <Price amount={nightlyNaira} /> × {nights || "–"} night{nights === 1 ? "" : "s"}
          </dt>
          <dd>{totalNaira !== null ? <Price amount={totalNaira} /> : "—"}</dd>
        </div>
      </dl>

      <div className="mt-5 flex items-baseline justify-between">
        <span className="eyebrow !text-ivory-dim">Total</span>
        <span className="font-serif text-4xl">{totalNaira !== null ? <Price amount={totalNaira} /> : "—"}</span>
      </div>
      {!compact && <p className="mt-4 text-xs leading-relaxed text-stone">{bookingRules.chargesNote}</p>}
    </div>
  );
}
