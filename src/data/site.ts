/* =====================================================================
   ELICRIS APARTMENT: ALL SITE CONTENT LIVES IN THIS FILE
   ---------------------------------------------------------------------
   Edit text, prices, photos and amenities here. You should never need
   to open a component to change content.

   PHOTOS
   • Photos in /public/images/elicris/ come from the client's existing
     website (elicrishotels.com). They are small (≈600px wide) and are a
     stand-in until the new photoshoot. See ASSETS.md for what's needed.
   • To swap a photo: put the new file in /public/images and change the
     path below, e.g.  img("lounge-chandelier")  →  "/images/living-room.webp"
   • Compress photos first (https://squoosh.app, WebP, under ~400 KB):
     GitHub Pages can't shrink them for you.

   Anything marked  ⚠ CONFIRM WITH CLIENT  is a guess and must be checked.
   ===================================================================== */

/** The client's current photos (from elicrishotels.com), in /public/images/elicris/. */
const img = (name: string) => `/images/elicris/${name}.webp`;

/* ---------------------------------------------------------------------
   Brand & contact
   --------------------------------------------------------------------- */
export const brand = {
  name: "Elicris Apartment",
  shortName: "Elicris",
  parent: "Elicris Place",
  parentUrl: "https://elicrishotels.com",
  area: "Ikeja GRA",
  city: "Lagos",
  address: "86 Oduduwa Crescent, Ikeja GRA, Lagos, Nigeria",
  // ⚠ CONFIRM: elicrishotels.com lists +234 916 714 0000. Which number takes bookings?
  phoneDisplay: "+234 805 555 0061",
  phoneHref: "tel:+2348055550061",
  /** Digits only, international format, no "+". Used for wa.me links. */
  whatsapp: "2348055550061",
  instagramHandle: "@elicris_place",
  instagramUrl: "https://instagram.com/elicris_place",
  /** Default message for the floating WhatsApp button. */
  whatsappGreeting: "Hi, I'm interested in staying at Elicris Apartment.",
};

export const whatsappLink = (message: string) =>
  `https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(message)}`;

/* ---------------------------------------------------------------------
   Navigation (menu overlay). `href` must match a section id.
   --------------------------------------------------------------------- */
export const nav = [
  { label: "Apartments", href: "#apartments", image: img("suite-lounge") },
  { label: "Inside", href: "#inside", image: img("lounge-chandelier") },
  { label: "Facilities", href: "#facilities", image: img("pool") },
  { label: "Location", href: "#location", image: img("gate-entrance") },
  { label: "Gallery", href: "#gallery", image: img("one-bed-suite") },
  { label: "Book", href: "#book", image: img("bedroom-panelled") },
];

/* ---------------------------------------------------------------------
   0 + 1. Preloader and hero ("The Arrival")
   --------------------------------------------------------------------- */
export const hero = {
  eyebrow: "Elicris Apartment · Ikeja GRA",
  headline: "A home in GRA,\nserviced like a hotel.",
  /** This word in the headline is set in gold italic. */
  headlineEmphasis: "serviced",
  primaryCta: { label: "Reserve", href: "#book" },
  secondaryCta: { label: "Explore", href: "#apartments" },
  scrollHint: "Scroll to come in",

  /** The 2.5D walk-in uses three photos, in this order. */
  scenes: {
    street: img("gate-entrance"), // the gated front, from the street
    door: img("building-front"), // the building entrance
    living: img("lounge-chandelier"), // the living room
  },

  /**
   * FUTURE UPGRADE: real filmed walk-in.
   * Export 120–150 frames from the walk-in video (see README) into
   * /public/images/arrival/ as frame-001.webp … frame-150.webp, then set:
   *
   *   frames: { count: 150, path: (i) => `/images/arrival/frame-${String(i).padStart(3, "0")}.webp` },
   *
   * The hero switches to the canvas image-sequence automatically.
   * Leave as `null` to keep the layered-photo effect.
   */
  frames: null as null | { count: number; path: (index: number) => string },
};

/* ---------------------------------------------------------------------
   2. Statement
   --------------------------------------------------------------------- */
export const statement = {
  eyebrow: "The feeling",
  text: "Quiet streets. Full-time power. Everything handled, so you just live.",
  /** Words shown in gold italic. Must match words in `text` exactly. */
  emphasis: ["power.", "live."],
};

/* ---------------------------------------------------------------------
   3. Apartments
   ⚠ CONFIRM WITH CLIENT: names, sizes, guests and prices are placeholders.
   --------------------------------------------------------------------- */
export type Apartment = {
  id: string;
  name: string;
  shortName: string;
  bedrooms: number;
  bathrooms: number;
  sleeps: number;
  sizeSqm: number;
  /** Nightly price in Naira. Shown as "from ₦… / night". */
  priceFrom: number;
  tagline: string;
  description: string;
  features: string[];
  image: string;
  gallery: string[];
};

export const apartmentsIntro = {
  eyebrow: "The apartments",
  title: "Three ways\nto stay",
  body: "Each apartment is fully furnished and serviced, with modern, comfortable finishes, fast Wi-Fi and power that never blinks.",
};

// Types and prices taken from elicrishotels.com/apartment (Studio ₦80,000,
// One Bed ₦120,000, Two Bed ₦150,000). ⚠ CONFIRM they are current.
// Sizes, guest numbers and features are still guesses. ⚠ CONFIRM
export const apartments: Apartment[] = [
  {
    id: "studio",
    name: "The Studio",
    shortName: "Studio",
    bedrooms: 0,
    bathrooms: 1,
    sleeps: 2,
    sizeSqm: 35, // ⚠ CONFIRM
    priceFrom: 80000,
    tagline: "For the solo traveller who wants it simple",
    description:
      "An open-plan studio with a large bed, a kitchenette and a smart TV, complemented with modern amenities for a wonderful stay. Ideal for business trips and short stays.",
    features: ["Large bed", "Kitchenette", "Smart TV", "Air-conditioning", "Work desk"],
    image: img("studio"),
    gallery: [img("workspace"), img("bedroom-desk")],
  },
  {
    id: "one-bedroom",
    name: "One-Bedroom Suite",
    shortName: "1-Bedroom",
    bedrooms: 1,
    bathrooms: 1,
    sleeps: 2,
    sizeSqm: 55, // ⚠ CONFIRM
    priceFrom: 120000,
    tagline: "A sitting area and a quiet bedroom",
    description:
      "A calm bedroom with heavy curtains and soft lighting, a sitting area for guests or calls, and modern, luxurious finishes throughout.",
    features: ["King bed", "Sitting area", "Smart TV", "Mini fridge", "Air-conditioning"],
    image: img("one-bed-suite"),
    gallery: [img("suite-lounge"), img("bedroom-warm")],
  },
  {
    id: "two-bedroom",
    name: "Two-Bedroom Residence",
    shortName: "2-Bedroom",
    bedrooms: 2,
    bathrooms: 2,
    sleeps: 4,
    sizeSqm: 90, // ⚠ CONFIRM
    priceFrom: 150000,
    tagline: "Room for family, friends or a small team",
    description:
      "Two bedrooms and an open-plan lounge with a chandelier, sofas and a kitchenette. Experience luxury in style, ideal for families and longer stays.",
    features: ["2 bedrooms", "Open-plan lounge", "Kitchenette", "Smart TVs", "Air-conditioning"],
    image: img("open-lounge"),
    gallery: [img("lounge-chandelier"), img("bedroom-panelled")],
  },
];

/* ---------------------------------------------------------------------
   4. Inside the apartment
   (No bathroom photo yet, so the 4th room is the workspace. Swap it back
   to "Bathroom" once the photoshoot is done.)
   --------------------------------------------------------------------- */
export const insideIntro = { eyebrow: "Inside the apartment" };

export const rooms = [
  {
    name: "Living",
    title: "Room to\nexhale",
    body: "Deep sofas, a soft chandelier glow and a big screen. A living room made for slow mornings and long evenings.",
    image: img("lounge-chandelier"),
  },
  {
    name: "Kitchen",
    title: "Cook like\nyou're home",
    body: "A kitchenette with a fridge and everything you need for breakfast in, a quick lunch or a late snack.", // ⚠ CONFIRM
    image: img("studio"),
  },
  {
    name: "Bedroom",
    title: "Sleep,\nproperly",
    body: "Hotel-grade beds, crisp linen changed for you, heavy curtains and quiet air-conditioning.",
    image: img("bedroom-warm"),
  },
  {
    name: "Workspace",
    title: "Work,\nundisturbed",
    body: "A proper desk, a comfortable chair, fast Wi-Fi and power that stays on through every call.",
    image: img("workspace"),
  },
];

/* ---------------------------------------------------------------------
   5. Facilities
   ⚠ CONFIRM WITH CLIENT: every item below is a placeholder guess.
   `icon` must be one of: power | security | wifi | housekeeping | parking | airport
   --------------------------------------------------------------------- */
export const facilitiesIntro = {
  eyebrow: "Facilities",
  title: "Everything,\nhandled",
};

export const facilities = [
  { icon: "power", title: "24/7 power", body: "Grid, inverter and generator backup. The lights stay on." }, // ⚠ CONFIRM WITH CLIENT
  { icon: "security", title: "Round-the-clock security", body: "Gated compound, CCTV and guards on site day and night." }, // ⚠ CONFIRM WITH CLIENT
  { icon: "wifi", title: "Fast Wi-Fi", body: "High-speed fibre in every apartment, good for video calls." }, // ⚠ CONFIRM WITH CLIENT
  { icon: "housekeeping", title: "Daily housekeeping", body: "Fresh linen, towels and a tidy home, every day." }, // ⚠ CONFIRM WITH CLIENT
  { icon: "parking", title: "Secure parking", body: "Off-street parking inside the compound." }, // ⚠ CONFIRM WITH CLIENT
  { icon: "airport", title: "Airport pickup", body: "We'll meet you at arrivals. Ask when you book." }, // ⚠ CONFIRM WITH CLIENT
] as const;

export type FacilityIcon = (typeof facilities)[number]["icon"];

/* ---------------------------------------------------------------------
   6. Neighbourhood map
   x / y are positions on the stylised map, in percent (0–100).
   The apartment pin sits at `home`.
   ⚠ CONFIRM WITH CLIENT: all drive times are rough placeholders.
   --------------------------------------------------------------------- */
export const neighbourhood = {
  eyebrow: "The neighbourhood",
  title: "Quiet GRA,\nclose to everything",
  body: "Ikeja GRA is one of Lagos's calmest, greenest districts: tree-lined streets, embassies and old homes, minutes from the airport and the city's business hubs.",
  home: { x: 46, y: 54, label: "Elicris Apartment" },
  places: [
    { name: "Murtala Muhammed Airport", time: "15 min", x: 22, y: 16 }, // ⚠ CONFIRM
    { name: "Ikeja City Mall", time: "10 min", x: 78, y: 30 }, // ⚠ CONFIRM
    { name: "Allen Avenue", time: "10 min", x: 74, y: 72 }, // ⚠ CONFIRM
    { name: "Computer Village", time: "12 min", x: 30, y: 84 }, // ⚠ CONFIRM
    { name: "Victoria Island", time: "45 min", x: 90, y: 92 }, // ⚠ CONFIRM
  ],
};

/* ---------------------------------------------------------------------
   7. Gallery. Supports photos and short videos.
   For a video: { type: "video", src: "/images/terrace.mp4", poster: "/images/terrace.jpg", title: "…" }
   Keep videos short (5–10s), muted, 1280px wide, under ~4MB.
   --------------------------------------------------------------------- */
export type GalleryItem =
  | { type: "image"; src: string; title: string }
  | { type: "video"; src: string; poster: string; title: string };

export const galleryIntro = {
  eyebrow: "Gallery",
  title: "A look around",
  hint: "Drag or scroll",
};

export const gallery: GalleryItem[] = [
  { type: "image", src: img("lounge-chandelier"), title: "The lounge" },
  { type: "image", src: img("one-bed-suite"), title: "One-bedroom suite" },
  { type: "image", src: img("pool"), title: "The pool" }, // ⚠ CONFIRM apartment guests can use it
  { type: "image", src: img("bedroom-panelled"), title: "Bedroom" },
  { type: "image", src: img("suite-lounge"), title: "Suite sitting area" },
  { type: "image", src: img("restaurant"), title: "Restaurant" }, // ⚠ CONFIRM
  { type: "image", src: img("open-lounge"), title: "Open-plan lounge" },
  { type: "image", src: img("bedroom-warm"), title: "Bedroom" },
  { type: "image", src: img("bar"), title: "The bar" }, // ⚠ CONFIRM
  { type: "image", src: img("studio"), title: "The Studio" },
  { type: "image", src: img("workspace"), title: "Workspace" },
  { type: "image", src: img("building-front"), title: "Elicris Place" },
  // { type: "video", src: "/images/walkthrough.mp4", poster: "/images/walkthrough.jpg", title: "Walkthrough" },
];

/* ---------------------------------------------------------------------
   8. Reviews
   ⚠ PLACEHOLDER TEXT: replace with real guest reviews (with permission).
   Do not publish these as real reviews.
   --------------------------------------------------------------------- */
export const reviewsIntro = {
  eyebrow: "Guest notes",
  title: "What guests say",
  note: "Sample text for the demo. Real guest reviews will go here.",
};

export const reviews = [
  { rating: 5, text: "Placeholder review: calm, spotless and the power never went off once during our stay.", author: "Placeholder · Business stay" },
  { rating: 5, text: "Placeholder review: felt like a private home with hotel service. The housekeeping was excellent.", author: "Placeholder · Family stay" },
  { rating: 5, text: "Placeholder review: perfect for an early flight, the airport was close and pickup was on time.", author: "Placeholder · Weekend stay" },
  { rating: 5, text: "Placeholder review: quiet street, fast Wi-Fi and a kitchen we actually used every day.", author: "Placeholder · Long stay" },
  { rating: 5, text: "Placeholder review: beautifully finished apartment and a team that answered on WhatsApp in minutes.", author: "Placeholder · Business stay" },
  { rating: 5, text: "Placeholder review: we extended our stay twice. That says it all.", author: "Placeholder · Relocation" },
];

/* ---------------------------------------------------------------------
   9. Booking
   --------------------------------------------------------------------- */
export const booking = {
  eyebrow: "Book your stay",
  title: "Come home\nto GRA",
  body: "Choose your dates and we'll confirm availability on WhatsApp, usually within minutes.",
  maxGuests: 8,
  image: img("bedroom-panelled"),
};

/* ---------------------------------------------------------------------
   10. Footer
   --------------------------------------------------------------------- */
export const footer = {
  wordmark: "ELICRIS",
  line: "Serviced apartments in Ikeja GRA, Lagos.",
};
