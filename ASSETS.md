# Elicris Apartment: what we need from the client

Everything below replaces a placeholder in the demo. Photos go in `public/images/`,
and their paths go in `src/data/site.ts`.

> **Important for GitHub Pages:** the host can't shrink images, so every photo must
> be compressed **before** it's added. Run each one through https://squoosh.app
> (WebP, quality ~75) and aim for **under 400 KB** each.

---

## A. Brand graphics

| # | Item | Format & size | Where it appears |
|---|------|---------------|------------------|
| 1 | **Logo** (Elicris Apartment / Elicris Place) | **SVG** (vector), plus a transparent PNG ~2000px wide. A light version (ivory/gold) for dark backgrounds is essential, because the site is dark. | Top bar, footer |
| 2 | **Monogram / icon mark** (the "E" or the brand symbol) | **SVG**, ideally as a **thin line drawing** (strokes, not filled shapes) so the preloader can "draw" it | Preloader, top bar, map pin |
| 3 | **Favicon / app icon** | Square PNG, **512 × 512**, simple mark on a solid background | Browser tab, phone home screen |
| 4 | **Link preview image** | JPG **1200 × 630** | The picture shown when the link is shared on WhatsApp, Instagram DMs, Facebook, etc. |
| 5 | Brand guide (if one exists) | Hex colour codes + font names | Lets us match the site exactly |

## B. Photos

Landscape photos: **2400 px wide**, JPG or WebP. Shoot in the evening with the lights on: warm, tidy, no people, no clutter.

### Hero: "The Arrival" (3 photos, or 1 video)
| File (suggested name) | Shot |
|---|---|
| `hero-street.jpg` | The building/gate from the street, **at dusk**, lights on |
| `hero-door.jpg` | The front door, **straight-on and centred** (the site splits this photo down the middle so it opens like double doors) |
| `hero-living.jpg` | The living room, wide, warm lamps on (the site "lights it up" at the end) |

**Upgrade option:** a 6–8 second video walking from the gate, through the door, into the living room.
Film on a gimbal, slow and steady, 1080p or 4K. (See README, "Upgrade the hero".)

### Apartments: per apartment type
| Shot | Format |
|---|---|
| 1 **cover photo** | **Portrait 1600 × 2000** (the cards are tall), with the main subject in the centre |
| 2 extra photos | Landscape, used in the full-screen detail view |

There are 4 types in the demo (Studio, 1-Bed, 2-Bed, 3-Bed), so **4 portrait + 8 landscape** photos.

### Inside the apartment (4 photos)
`inside-living.jpg`, `inside-kitchen.jpg`, `inside-bedroom.jpg`, `inside-bathroom.jpg`.
Landscape, with the subject centred, since phones crop the sides.

### Gallery (8–12 photos + optional videos)
A mix of details and wide shots: balcony, dining, textures, linens, the exterior at night.
**Videos (optional, 1–3):** MP4 (H.264), 1280 px wide, 5–10 seconds, no sound needed,
**under 4 MB**, plus a JPG "poster" frame for each.

### Booking background (1 photo)
A calm, darker detail shot, e.g. a made bed or a lamp-lit corner.

### Menu (6 photos, can reuse the ones above)
Apartments · Inside · Facilities · Location (exterior) · Gallery · Book.

**Total: about 28–32 photos**, many of which can come from one good shoot.

---

## C. Information to confirm (not graphics, but needed)

Search `src/data/site.ts` for `⚠ CONFIRM`.

- [ ] Apartment types, sizes (m²), bedrooms/bathrooms, max guests, **nightly prices**
- [ ] Facilities: 24/7 power, security, Wi-Fi, housekeeping, parking, airport pickup (true? anything to add?)
- [ ] Drive times: airport, Ikeja City Mall, Allen Avenue, Computer Village, Victoria Island
- [ ] **Real guest reviews** (with permission), or remove the section until they exist
- [ ] Instagram handle and phone/WhatsApp number are correct
- [ ] Domain name (e.g. elicrisapartment.com) for when the site goes live
