-- =====================================================================
-- LOCAL / STAGING SEED DATA. Loaded by `supabase db reset`, never in
-- production migrations.
--
-- Verified from elicrishotels.com/apartment: category names and nightly
-- prices (Studio ₦80,000, One Bed ₦120,000, Two Bed ₦150,000).
-- ⚠ PLACEHOLDERS until the owner confirms: max_guests, bedrooms,
--   amenities, and the NUMBER OF UNITS (2 per category below).
-- =====================================================================
insert into public.apartment_categories (slug, name, description, nightly_rate_kobo, max_guests, bedrooms, sort_order, data_verified)
values
  ('studio',        'The Studio',            'Open-plan studio with kitchenette.',               8000000,  2, 0, 1, false),
  ('one-bedroom',   'One-Bedroom Suite',     'Separate sitting area and a quiet bedroom.',       12000000, 2, 1, 2, false),
  ('two-bedroom',   'Two-Bedroom Residence', 'Two bedrooms and an open-plan lounge.',            15000000, 4, 2, 3, false)
on conflict (slug) do nothing;

insert into public.apartment_units (category_id, label)
select c.id, u.label
from public.apartment_categories c
cross join lateral (values (c.name || ' 1'), (c.name || ' 2')) as u(label)
on conflict do nothing;

update public.settings set staff_notification_email = 'bookings@example.com';
