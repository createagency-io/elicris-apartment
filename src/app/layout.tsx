import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { brand } from "@/data/site";
import "./globals.css";

// Headings: thin, elegant serif. Body: clean sans.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Full site address, so link previews (WhatsApp, Instagram…) can find the
  // preview image. Set automatically by the GitHub Pages workflow.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: `${brand.name} · Serviced apartments in ${brand.area}, Lagos`,
  description:
    "Serviced apartments at 86 Oduduwa Crescent, Ikeja GRA. A home in GRA, serviced like a hotel: 24/7 power, security, housekeeping and easy WhatsApp booking.",
  openGraph: {
    title: brand.name,
    description: "A home in GRA, serviced like a hotel.",
    type: "website",
    locale: "en_NG",
  },
};

export const viewport: Viewport = {
  themeColor: "#1a0d05",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable} antialiased`}>
      <body className="grain">
        {/* If JavaScript is off, skip the preloader so the page is still usable. */}
        <noscript>
          <style>{".preloader{display:none!important}"}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
