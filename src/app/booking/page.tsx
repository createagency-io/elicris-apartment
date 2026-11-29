import type { Metadata } from "next";
import { BookingShell } from "@/components/booking/BookingShell";
import { BookingStatusView } from "@/components/booking/BookingStatusView";
import { brand } from "@/data/site";

export const metadata: Metadata = {
  title: `Your booking · ${brand.name}`,
  // Private pages: never index.
  robots: { index: false, follow: false },
};

export default function BookingPage() {
  return (
    <BookingShell>
      <BookingStatusView />
    </BookingShell>
  );
}
