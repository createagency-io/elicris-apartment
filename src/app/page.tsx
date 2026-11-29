import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { Preloader } from "@/components/Preloader";
import { Header } from "@/components/Header";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Hero } from "@/components/sections/hero/Hero";
import { Statement } from "@/components/sections/Statement";
import { Apartments } from "@/components/sections/apartments/Apartments";
import { Inside } from "@/components/sections/Inside";
import { Facilities } from "@/components/sections/Facilities";
import { Neighbourhood } from "@/components/sections/Neighbourhood";
import { Gallery } from "@/components/sections/gallery/Gallery";
import { Reviews } from "@/components/sections/Reviews";
import { Booking } from "@/components/sections/Booking";
import { Footer } from "@/components/sections/Footer";

/**
 * The whole site is one page. Sections appear in this order;
 * reorder or remove a line here to change the page.
 * All text, prices and photos live in src/data/site.ts.
 */
export default function Home() {
  return (
    <SmoothScroll>
      <Preloader />
      <Header />
      <main>
        <Hero />
        <Statement />
        <Apartments />
        <Inside />
        <Facilities />
        <Neighbourhood />
        <Gallery />
        <Reviews />
        <Booking />
      </main>
      <Footer />
      <WhatsAppButton />
    </SmoothScroll>
  );
}
