"use client";

import { withBase } from "@/lib/paths";

/** Fired when a "Check availability" button wants to preselect an apartment in the booking form. */
export const SELECT_APARTMENT_EVENT = "elicris:select-apartment";

/** Query string for the booking page (/book), skipping empty values. */
export function bookingQuery(opts: { apartment?: string; checkIn?: string; checkOut?: string; guests?: number }) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(opts)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return `/book${s ? `?${s}` : ""}`;
}

/** Opens the booking flow, optionally with an apartment already chosen. */
export function goToBooking(apartmentId?: string) {
  window.location.assign(withBase(bookingQuery({ apartment: apartmentId })));
}
