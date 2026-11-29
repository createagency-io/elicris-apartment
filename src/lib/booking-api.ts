/**
 * Client for the booking API (Supabase Edge Function `booking`).
 *
 * Two modes:
 *  • "request" (default): online booking is switched off. The booking flow
 *    still works end-to-end but finishes with a WhatsApp booking request.
 *    No holds, payments or database writes happen.
 *  • "online": enabled only when ALL of these are set at build time:
 *      NEXT_PUBLIC_BOOKING_ENABLED=true
 *      NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
 *      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   (public by design)
 *    Turn it on only after inventory, capacities and booking rules are
 *    approved and the API is deployed (see docs/booking-system).
 *
 * Never put secret keys (service role, Paystack secret) in NEXT_PUBLIC_* vars.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const ENABLED = process.env.NEXT_PUBLIC_BOOKING_ENABLED === "true";

export type BookingMode = "online" | "request";
export const bookingMode: BookingMode = ENABLED && SUPABASE_URL && PUBLISHABLE_KEY ? "online" : "request";

export type AvailabilityCategory = {
  slug: string;
  name: string;
  nightlyRateKobo: number;
  totalKobo: number;
  maxGuests: number;
  detailsVerified: boolean;
  available: boolean;
  unitsAvailable: number;
  fitsGuests: boolean;
};

export type Availability = {
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  categories: AvailabilityCategory[];
};

export type HoldRequest = {
  category: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  fullName: string;
  email: string;
  phone: string;
  specialRequests?: string;
};

export type Hold = {
  reference: string;
  accessToken: string;
  totalKobo: number;
  nights: number;
  holdExpiresAt: string;
};

export type BookingStatus =
  | "PENDING" | "PAYMENT_INITIATED" | "PAYMENT_VERIFICATION" | "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT"
  | "PAYMENT_FAILED" | "EXPIRED" | "CANCELLED" | "REFUND_PENDING" | "REFUNDED";

export type CustomerBooking = {
  reference: string;
  confirmationNumber: string | null;
  status: BookingStatus;
  holdActive: boolean;
  holdExpiresAt: string | null;
  apartment: { slug: string; name: string };
  guestName: string;
  guestEmail: string;
  guests: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  checkInTime: string;
  checkOutTime: string;
  nightlyRateKobo: number;
  totalKobo: number;
  payments: { reference: string; method: string; status: string; amountKobo: number; paidAt: string | null }[];
};

export class BookingApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (bookingMode !== "online") throw new BookingApiError(0, "offline", "Online booking isn't open yet.");
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/booking/${path}`, {
      ...init,
      headers: { apikey: PUBLISHABLE_KEY!, "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    throw new BookingApiError(0, "network", "We couldn't reach the booking system. Check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new BookingApiError(res.status, body?.error?.code ?? "error", body?.error?.message ?? "Something went wrong.");
  }
  return body as T;
}

export const bookingApi = {
  availability: (checkIn: string, checkOut: string, guests: number) =>
    call<Availability>(`availability?${new URLSearchParams({ checkIn, checkOut, guests: String(guests) })}`),
  createHold: (req: HoldRequest) => call<Hold>("holds", { method: "POST", body: JSON.stringify(req) }),
  view: (reference: string, token: string) =>
    call<CustomerBooking>("view", { method: "POST", body: JSON.stringify({ reference, token }) }),
  release: (reference: string, token: string) =>
    call<void>("release", { method: "POST", body: JSON.stringify({ reference, token }) }),
};

/**
 * The private booking link. The secret token sits after "#", which browsers
 * never send to any server, so it can't leak into logs.
 */
export function bookingLink(reference: string, token: string) {
  return `/booking#ref=${encodeURIComponent(reference)}&t=${encodeURIComponent(token)}`;
}
