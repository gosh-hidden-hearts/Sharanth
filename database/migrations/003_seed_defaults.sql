-- ==============================================================================
-- 003_seed_defaults.sql
-- US - Our Private Universe | Initial Non-Secret Defaults
-- ==============================================================================

-- Placeholder partner rows (update emails, display names, and firebase_uid after Firebase setup)
INSERT INTO public.users (email, display_name, role, bio)
VALUES
  ('partner1@example.com', 'Partner One', 'partner_1', 'Co-creator of our private universe.'),
  ('partner2@example.com', 'Partner Two', 'partner_2', 'Co-creator of our private universe.')
ON CONFLICT (role) DO NOTHING;

-- Default couple settings row
INSERT INTO public.couple_settings (space_title, relationship_intro)
SELECT
  'US — Our Private Universe',
  'A quiet digital sanctuary built for our memories, private words, and shared dreams.'
WHERE NOT EXISTS (SELECT 1 FROM public.couple_settings);

-- Seed the 7 core memory categories
INSERT INTO public.memory_albums (slug, name, description, is_system, mega_folder_path)
VALUES
  ('our-first-memories', 'Our First Memories', 'Where our story first began.', TRUE, 'MEGA/SHARED/MEMORIES'),
  ('special-days', 'Special Days', 'Anniversaries and unforgettable milestones.', TRUE, 'MEGA/SHARED/SPECIAL_DAYS'),
  ('birthday-memories', 'Birthday Memories', 'Birthdays celebrated together.', TRUE, 'MEGA/SHARED/MEMORIES'),
  ('travel-memories', 'Travel Memories', 'Trips, adventures, and places we loved.', TRUE, 'MEGA/SHARED/PHOTOS'),
  ('favourite-moments', 'Favourite Moments', 'Our most cherished everyday highlights.', TRUE, 'MEGA/SHARED/MEMORIES'),
  ('random-memories', 'Random Memories', 'Spontaneous candid frames.', TRUE, 'MEGA/SHARED/PHOTOS'),
  ('shared-memories', 'Shared Memories', 'Everything we save side by side.', TRUE, 'MEGA/SHARED/MEMORIES')
ON CONFLICT (slug) DO NOTHING;

-- Seed modular registry entries
INSERT INTO public.app_modules (id, name, route, icon, description, sort_order, is_enabled)
VALUES
  ('home', 'Home', '/', 'Sparkles', 'Couple sanctuary dashboard', 0, TRUE),
  ('safety-locker', 'Safety Locker', '/safety-locker', 'LockKeyhole', 'Client-side encrypted personal vault', 1, TRUE),
  ('memories', 'Memories', '/memories', 'Images', 'Shared photo & video memories', 2, TRUE),
  ('mega-cloud', 'MEGA Cloud', '/mega-cloud', 'Cloud', 'Direct MEGA Cloud explorer & uploads', 3, TRUE),
  ('private-chat', 'Private Chat', '/private-chat', 'MessageCircleHeart', 'Real-time private couple chat', 4, TRUE),
  ('quotes', 'Love Quotes', '/quotes', 'HeartHandshake', 'Daily love quotes & personal notes', 5, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Seed initial romantic quotes
INSERT INTO public.favourite_quotes (quote_text, author, category, is_favorite, is_daily_featured)
SELECT
  'In all the world, there is no heart for me like yours.',
  'Maya Angelou',
  'daily_love',
  TRUE,
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.favourite_quotes);
