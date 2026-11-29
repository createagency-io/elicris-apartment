import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { Preloader } from "@/components/Preloader";
import { Header } from "@/components/Header";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Hero } from "@/components/sections/hero/Hero";

/**
 * The whole site is one page. Sections appear in this order;
 * reorder or remove a line here to change the page.
 */
export default function Home() {
  return (
    <SmoothScroll>
      <Preloader />
      <Header />
      <main>
        <Hero />
      </main>
      <WhatsAppButton />
    </SmoothScroll>
  );
}
