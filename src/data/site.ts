/* =====================================================================
   ELICRIS APARTMENT: ALL SITE CONTENT LIVES IN THIS FILE
   ---------------------------------------------------------------------
   Edit text, prices, photos and amenities here. You should never need
   to open a component to change content.

   PHOTOS & VIDEO (all in /public/images/elicris/)
   • Client photoshoot (sharp, 1080px): green-lounge, front-door-dining,
     dining-lounge, lounge-tv, kitchen.
   • Client walkthrough video → short silent clips tour-*.mp4 (+ .webp
     posters) and stills bedroom-tour / bedroom-suite.
   • Older, smaller photos from elicrishotels.com (≈600px): the rest.
   ⚠ CONFIRM which apartment type each photo/video shows before using
     them on specific apartment cards.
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
  // Official booking number (calls + WhatsApp), confirmed by the agency.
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
  { label: "Apartments", href: "#apartments", image: img("lounge-tv") },
  { label: "Inside", href: "#inside", image: img("green-lounge") },
  { label: "Facilities", href: "#facilities", image: img("pool") },
  { label: "Location", href: "#location", image: img("gate-entrance") },
  { label: "Gallery", href: "#gallery", image: img("bedroom-tour") },
  { label: "Book", href: "#book", image: img("dining-lounge") },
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
    door: img("front-door-dining"), // the apartment's front door, straight on
    living: img("lounge-tv"), // the living room with its warm cove lighting
  },

  /**
   * Walkthrough video that starts playing once you're through the front
   * doors (full screen on phones, inside an arched window on desktop).
   * Short, silent, under ~2MB. Set to null to use the photo only.
   */
  tour: { src: "/images/elicris/hero-tour.mp4", poster: img("hero-tour") } as null | { src: string; poster: string },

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
  /** Photo behind the sentence (heavily darkened). */
  background: img("green-lounge"),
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
   (No bathroom photo yet. Add one here when it's available.)
   --------------------------------------------------------------------- */
export const insideIntro = { eyebrow: "Inside the apartment" };

export const rooms = [
  {
    name: "Living",
    title: "Room to\nexhale",
    body: "Deep velvet sofas, a soft glow from the ceiling and a big screen. A living room made for slow mornings and long evenings.",
    image: img("green-lounge"),
  },
  {
    name: "Kitchen",
    title: "Cook like\nyou're home",
    body: "A fitted kitchen with a gas hob, oven, microwave, a full-size fridge and a washing machine.", // ⚠ CONFIRM per apartment type
    image: img("kitchen"),
  },
  {
    name: "Dining",
    title: "Dinner\nfor four",
    body: "A marble dining table for long breakfasts, work sessions or dinner in.",
    image: img("front-door-dining"),
  },
  {
    name: "Bedroom",
    title: "Sleep,\nproperly",
    body: "Hotel-grade beds, crisp linen changed for you, soft lighting and quiet air-conditioning.",
    image: img("bedroom-tour"),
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
  { type: "image", src: img("lounge-tv"), title: "The lounge" },
  { type: "video", src: "/images/elicris/tour-living.mp4", poster: img("tour-living"), title: "Living room tour" },
  { type: "image", src: img("front-door-dining"), title: "Dining & entrance" },
  { type: "image", src: img("bedroom-tour"), title: "Bedroom" },
  { type: "image", src: img("green-lounge"), title: "Velvet & light" },
  { type: "video", src: "/images/elicris/tour-bedroom.mp4", poster: img("tour-bedroom"), title: "Bedroom & wardrobe" },
  { type: "image", src: img("kitchen"), title: "Kitchen" },
  { type: "image", src: img("dining-lounge"), title: "Open-plan living" },
  { type: "video", src: "/images/elicris/tour-balcony.mp4", poster: img("tour-balcony"), title: "Balcony" },
  { type: "image", src: img("bedroom-suite"), title: "Lit wardrobes" },
  { type: "image", src: img("pool"), title: "The pool" }, // ⚠ CONFIRM apartment guests can use it
  { type: "video", src: "/images/elicris/tour-kitchen.mp4", poster: img("tour-kitchen"), title: "Kitchen tour" },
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
  image: img("dining-lounge"),
};

/* ---------------------------------------------------------------------
   Booking page (/book)
   ⚠ CONFIRM WITH OWNER: everything in bookingRules. Until capacities are
   confirmed, guest limits are shown as "to be confirmed" and the flow ends
   with a WhatsApp booking request instead of an online payment.
   --------------------------------------------------------------------- */
export const bookingRules = {
  capacitiesConfirmed: false,
  /** Guest limit offered while capacities are unconfirmed. */
  maxGuestsPerRequest: 8,
  maxNights: 60,
  maxAdvanceDays: 365,
  checkInTime: null as string | null, // e.g. "14:00"
  checkOutTime: null as string | null, // e.g. "12:00"
  chargesNote: "Any taxes, service charges or caution deposit will be confirmed before you pay.",
};

export const bookingPage = {
  eyebrow: "Reservations",
  title: "Book your\nstay",
  intro: "Choose your apartment and dates. It takes about a minute.",
  steps: ["Apartment", "Dates", "Your details", "Summary"],
  requestModeNote:
    "Online payment is coming soon. For now, send your booking request and we'll confirm availability and payment on WhatsApp, usually within minutes.",
};

/* ---------------------------------------------------------------------
   10. Footer
   --------------------------------------------------------------------- */
export const footer = {
  wordmark: "ELICRIS",
  line: "Serviced apartments in Ikeja GRA, Lagos.",
};
