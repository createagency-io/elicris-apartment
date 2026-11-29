"use client";

import { scrollToTarget } from "@/lib/scroll";

/** Fired when a "Check availability" button wants to preselect an apartment in the booking form. */
export const SELECT_APARTMENT_EVENT = "elicris:select-apartment";

export function goToBooking(apartmentId?: string) {
  if (apartmentId) {
    window.dispatchEvent(new CustomEvent<string>(SELECT_APARTMENT_EVENT, { detail: apartmentId }));
  }
  scrollToTarget("#book");
}
