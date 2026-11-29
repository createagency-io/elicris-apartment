/* =====================================================================
   ELICRIS APARTMENT: ALL SITE CONTENT LIVES IN THIS FILE
   ---------------------------------------------------------------------
   Edit text, prices, photos and amenities here. You should never need
   to open a component to change content.

   PHOTOS
   • Right now most photos are placeholders from Unsplash (free licence).
   • To use the client's photos: drop them into /public/images and change
     the path, e.g.  image: ph("1600210492486-724fe5c67fb0")
                 →  image: "/images/living-room.jpg"
   • Landscape photos ~2400px wide are ideal. JPG is fine: Next.js
     automatically converts them to AVIF/WebP for visitors.

   Anything marked  ⚠ CONFIRM WITH CLIENT  is a guess and must be checked.
   ===================================================================== */

/** Builds an Unsplash placeholder URL. Delete once real photos are in. */
const ph = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=2400&q=80`;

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
  { label: "Apartments", href: "#apartments", image: ph("1600607687939-ce8a6c25118c") },
  { label: "Inside", href: "#inside", image: ph("1616486338812-3dadae4b4ace") },
  { label: "Facilities", href: "#facilities", image: ph("1582719478250-c89cae4dc85b") },
  { label: "Location", href: "#location", image: ph("1600596542815-ffad4c1539a9") },
  { label: "Gallery", href: "#gallery", image: ph("1618221195710-dd6b41faaea6") },
  { label: "Book", href: "#book", image: ph("1505693416388-ac5ce068fe85") },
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
    street: ph("1600596542815-ffad4c1539a9"), // outside, at dusk
    door: ph("1600585154340-be6161a56a0c"), // the entrance
    living: ph("1600210492486-724fe5c67fb0"), // the living room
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
  title: "Four ways\nto stay",
  body: "Each apartment is fully furnished and serviced daily, with a real kitchen, fast Wi-Fi and power that never blinks.",
};

export const apartments: Apartment[] = [
  {
    id: "studio",
    name: "The Studio",
    shortName: "Studio",
    bedrooms: 0,
    bathrooms: 1,
    sleeps: 2,
    sizeSqm: 38,
    priceFrom: 85000, // ⚠ CONFIRM
    tagline: "For the solo traveller who wants it simple",
    description:
      "An open-plan studio with a king bed, a work desk by the window and a compact kitchen. Ideal for business trips and short stays.",
    features: ["King bed", "Work desk", "Kitchenette", "Smart TV", "Rain shower"],
    image: ph("1522708323590-d24dbb6b0267"),
    gallery: [ph("1502672260266-1c1ef2d93688"), ph("1584622650111-993a426fbf0a")],
  },
  {
    id: "one-bedroom",
    name: "One-Bedroom Suite",
    shortName: "1-Bedroom",
    bedrooms: 1,
    bathrooms: 1,
    sleeps: 2,
    sizeSqm: 62,
    priceFrom: 120000, // ⚠ CONFIRM
    tagline: "A separate living room and a quiet bedroom",
    description:
      "A calm bedroom with blackout curtains, a separate living room for guests or calls, and a fully equipped kitchen.",
    features: ["King bed", "Separate lounge", "Full kitchen", "Washer", "Balcony"],
    image: ph("1631049307264-da0ec9d70304"),
    gallery: [ph("1616594039964-ae9021a400a0"), ph("1556911220-bff31c812dba")],
  },
  {
    id: "two-bedroom",
    name: "Two-Bedroom Residence",
    shortName: "2-Bedroom",
    bedrooms: 2,
    bathrooms: 2,
    sleeps: 4,
    sizeSqm: 95,
    priceFrom: 180000, // ⚠ CONFIRM
    tagline: "Room for family, friends or a small team",
    description:
      "Two en-suite bedrooms either side of a generous living and dining room. The most-booked apartment for families and longer stays.",
    features: ["2 en-suite bedrooms", "Dining for 6", "Full kitchen", "Washer & dryer", "Balcony"],
    image: ph("1600607687939-ce8a6c25118c"),
    gallery: [ph("1600566753086-00f18fb6b3ea"), ph("1552321554-5fefe8c9ef14")],
  },
  {
    id: "three-bedroom",
    name: "Three-Bedroom Penthouse",
    shortName: "3-Bedroom",
    bedrooms: 3,
    bathrooms: 3,
    sleeps: 6,
    sizeSqm: 160,
    priceFrom: 290000, // ⚠ CONFIRM
    tagline: "The top floor, with space to entertain",
    description:
      "Our largest apartment: three en-suite bedrooms, a wide lounge that opens to a private terrace, and a chef's kitchen.",
    features: ["3 en-suite bedrooms", "Private terrace", "Chef's kitchen", "Guest WC", "Dedicated parking"],
    image: ph("1600566753190-17f0baa2a6c3"),
    gallery: [ph("1618221195710-dd6b41faaea6"), ph("1582719478250-c89cae4dc85b")],
  },
];

/* ---------------------------------------------------------------------
   4. Inside the apartment
   --------------------------------------------------------------------- */
export const insideIntro = { eyebrow: "Inside the apartment" };

export const rooms = [
  {
    name: "Living",
    title: "Room to\nexhale",
    body: "Deep sofas, soft light and windows onto the trees of GRA. A living room made for slow mornings and long evenings.",
    image: ph("1616486338812-3dadae4b4ace"),
  },
  {
    name: "Kitchen",
    title: "Cook like\nyou're home",
    body: "A full kitchen with an oven, gas hob, fridge-freezer and everything you need, from a proper knife to a good kettle.",
    image: ph("1556911220-bff31c812dba"),
  },
  {
    name: "Bedroom",
    title: "Sleep,\nproperly",
    body: "Hotel-grade mattresses, crisp linen changed for you, blackout curtains and quiet air-conditioning.",
    image: ph("1616594039964-ae9021a400a0"),
  },
  {
    name: "Bathroom",
    title: "Hot water,\nalways",
    body: "Rain showers with steady pressure, fluffy towels and quality toiletries, refreshed every day.",
    image: ph("1552321554-5fefe8c9ef14"),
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
  { type: "image", src: ph("1600210492486-724fe5c67fb0"), title: "Living room" },
  { type: "image", src: ph("1616594039964-ae9021a400a0"), title: "Main bedroom" },
  { type: "image", src: ph("1556911220-bff31c812dba"), title: "Kitchen" },
  { type: "image", src: ph("1600596542815-ffad4c1539a9"), title: "Arrival" },
  { type: "image", src: ph("1552321554-5fefe8c9ef14"), title: "Bathroom" },
  { type: "image", src: ph("1618221195710-dd6b41faaea6"), title: "Lounge" },
  { type: "image", src: ph("1582719478250-c89cae4dc85b"), title: "Guest bedroom" },
  { type: "image", src: ph("1600566753086-00f18fb6b3ea"), title: "Dining" },
  { type: "image", src: ph("1502672260266-1c1ef2d93688"), title: "Studio" },
  { type: "image", src: ph("1493809842364-78817add7ffb"), title: "Reading corner" },
  // { type: "video", src: "/images/walkthrough.mp4", poster: "/images/walkthrough.jpg", title: "Walkthrough" },
];

/* ---------------------------------------------------------------------
   8. Reviews
   ⚠ PLACEHOLDER TEXT: replace with real guest reviews (with permission).
   Do not publish these as real reviews.
   --------------------------------------------------------------------- */
export const reviewsIntro = {
  eyebrow: "Guest notes",
  title: "Placeholder reviews",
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
  image: ph("1505693416388-ac5ce068fe85"),
};

/* ---------------------------------------------------------------------
   10. Footer
   --------------------------------------------------------------------- */
export const footer = {
  wordmark: "ELICRIS",
  line: "Serviced apartments in Ikeja GRA, Lagos.",
};
