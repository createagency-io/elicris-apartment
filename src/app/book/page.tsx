import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingShell } from "@/components/booking/BookingShell";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { brand } from "@/data/site";

export const metadata: Metadata = {
  title: `Book your stay · ${brand.name}`,
  description: "Choose your apartment and dates at Elicris Apartment, Ikeja GRA.",
};

export default function BookPage() {
  return (
    <BookingShell>
      {/* useSearchParams needs a Suspense boundary in a static export */}
      <Suspense>
        <BookingFlow />
      </Suspense>
    </BookingShell>
  );
}
