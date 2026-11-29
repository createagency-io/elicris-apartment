// Request validation. The database validates again (defence in depth),
// but rejecting bad input here gives faster, clearer errors.
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine(
  (s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s),
  "Not a real date",
);

const stay = {
  checkIn: isoDate,
  checkOut: isoDate,
};

export const availabilityQuery = z
  .object({ ...stay, guests: z.coerce.number().int().min(1).max(20).default(1) })
  .refine((v) => v.checkOut > v.checkIn, { message: "Check-out must be after check-in", path: ["checkOut"] });

export const createHoldBody = z
  .object({
    category: z.string().regex(/^[a-z0-9-]{2,40}$/),
    ...stay,
    guests: z.number().int().min(1).max(20),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(254),
    phone: z.string().trim().regex(/^\+?[0-9\s()-]{7,20}$/, "Enter a valid phone number"),
    specialRequests: z.string().trim().max(1000).optional().nullable(),
  })
  .strict()
  .refine((v) => v.checkOut > v.checkIn, { message: "Check-out must be after check-in", path: ["checkOut"] });

export const bookingAccessBody = z
  .object({
    reference: z.string().trim().toUpperCase().regex(/^ELA-[A-Z2-9]{6}$/, "Invalid booking reference"),
    token: z.string().regex(/^[0-9a-f]{64}$/, "Invalid booking link"),
  })
  .strict();

/** Turns a zod error into one readable sentence. */
export function describeIssues(err: z.ZodError): string {
  return err.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ");
}
