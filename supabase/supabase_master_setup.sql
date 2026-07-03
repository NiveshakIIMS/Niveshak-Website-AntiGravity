-- =====================================================================
-- SUPER MASTER SUPABASE SQL SCRIPT - NIVESHAK WEBSITE (Idempotent & Consolidated)
-- =====================================================================
-- INSTRUCTIONS: Run this entire script in the Supabase SQL Editor.
-- This script is fully idempotent: it can be run multiple times safely.
-- It preserves existing table data, restores default seed data if empty,
-- and enforces unified RLS security policies across all tables.
-- =====================================================================

-- 1. EXTENSIONS
create extension if not exists "uuid-ossp";

-- ============================================
-- 2. TABLES & SCHEMA DEFINITIONS
-- ============================================

-- 2.1 SITE_SETTINGS
create table if not exists public.site_settings (
  id text primary key,
  social_links jsonb default '[]'::jsonb,
  value text,
  updated_at timestamp with time zone default now()
);

-- 2.2 HERO SLIDES
create table if not exists public.hero_slides (
  id text primary key,
  image_url text,
  title text,
  subtitle text,
  object_fit text default 'cover',
  timer int default 5,
  created_at timestamp with time zone default now(),
  media_key text,
  storage_provider text default 'legacy',
  badge text,
  tagline text,
  description text
);
alter table public.hero_slides add column if not exists media_key text;
alter table public.hero_slides add column if not exists storage_provider text default 'legacy';
alter table public.hero_slides add column if not exists badge text;
alter table public.hero_slides add column if not exists tagline text;
alter table public.hero_slides add column if not exists description text;

-- 2.3 ABOUT CONTENT & SECTIONS
create table if not exists public.about_content (
  id text primary key,
  title text,
  description text,
  slides jsonb default '[]'::jsonb,
  cards jsonb default '[]'::jsonb,
  rich_content jsonb default '[]'::jsonb,
  updated_at timestamp with time zone default now()
);
alter table public.about_content add column if not exists rich_content jsonb default '[]'::jsonb;

create table if not exists public.about_sections (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    cards JSONB DEFAULT '[]'::jsonb,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.4 TEAM MEMBERS
create table if not exists public.team_members (
  id text primary key,
  name text,
  role text,
  image_url text,
  email text,
  linkedin text,
  details text,
  category text default 'Senior Team',
  display_order int default 0,
  created_at timestamp with time zone default now()
);
alter table public.team_members add column if not exists category text default 'Senior Team';

-- 2.5 MAGAZINES
create table if not exists public.magazines (
  id text primary key,
  title text,
  description text,
  pdf_url text,
  cover_image text,
  date date default current_date,
  media_key text,
  cover_media_key text,
  storage_provider text default 'legacy',
  created_at timestamp with time zone default now()
);
alter table public.magazines add column if not exists media_key text;
alter table public.magazines add column if not exists cover_media_key text;
alter table public.magazines add column if not exists storage_provider text default 'legacy';

-- 2.6 EVENTS
create table if not exists public.events (
  id text primary key,
  title text,
  description text,
  image_url text,
  status text check (status in ('upcoming', 'ongoing', 'completed')),
  date date default current_date,
  media_key text,
  storage_provider text default 'legacy',
  registration_link text,
  full_description text,
  event_time text,
  venue text,
  contact_info text,
  created_at timestamp with time zone default now()
);
alter table public.events add column if not exists media_key text;
alter table public.events add column if not exists storage_provider text default 'legacy';
alter table public.events add column if not exists registration_link text;
alter table public.events add column if not exists full_description text;
alter table public.events add column if not exists event_time text;
alter table public.events add column if not exists venue text;
alter table public.events add column if not exists contact_info text;

-- 2.7 NAV DATA
create table if not exists public.nav_data (
  id text primary key,
  date date unique not null,
  nav numeric(10, 2) not null,
  nifty numeric(10, 2) not null,
  created_at timestamp with time zone default now()
);

-- 2.8 NIF METRICS
create table if not exists public.nif_metrics (
  id text primary key,
  nav numeric(10, 2),
  aum text,
  monthly_return text,
  nifty_return text,
  inception_return text,
  top_holdings jsonb default '[]'::jsonb,
  sector_allocation jsonb default '[]'::jsonb,
  updated_at timestamp with time zone default now()
);

-- 2.9 NOTICES
create table if not exists public.notices (
  id text primary key,
  title text,
  date date default current_date,
  pdf_url text,
  link_url text,
  media_key text,
  storage_provider text default 'legacy',
  created_at timestamp with time zone default now()
);
alter table public.notices add column if not exists media_key text;
alter table public.notices add column if not exists storage_provider text default 'legacy';

-- 2.10 RESOURCES
create table if not exists public.resources (
  id uuid default gen_random_uuid() primary key,
  title text,
  description text,
  type text,
  url text,
  cover_image text,
  date date default current_date,
  created_at timestamp with time zone default now(),
  parent_id uuid references public.resources(id) on delete cascade,
  display_order integer default 0
);
alter table public.resources add column if not exists parent_id uuid references public.resources(id) on delete cascade;
alter table public.resources add column if not exists display_order integer default 0;
alter table public.resources drop constraint if exists resources_type_check;
alter table public.resources add constraint resources_type_check check (type in ('file', 'link', 'folder'));

-- 2.11 HALL OF FAME
create table if not exists public.hall_of_fame (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  role text,
  batch text not null,
  image_url text,
  linkedin text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 2.12 REDEMPTION CARDS
create table if not exists public.redemption_cards (
  id text primary key,
  title text not null,
  pdf_url text not null,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 2.13 NIF INVESTMENTS
create table if not exists public.nif_investments (
  year integer primary key,
  investment_date date not null,
  nav_value numeric(10, 4) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 2.14 TRADING DAYS
create table if not exists public.trading_days (
  year integer primary key,
  days integer not null default 252
);


-- ============================================
-- 3. SEED DEFAULT DATA (Idempotent & Preserved)
-- ============================================

-- 3.1 Social Links (Site Settings)
INSERT INTO public.site_settings (id, social_links)
VALUES (
  'settings',
  '[
    {"platform": "linkedin", "label": "LinkedIn", "url": "https://www.linkedin.com/company/niveshak-iim-shillong/", "isActive": true},
    {"platform": "instagram", "label": "Instagram", "url": "https://www.instagram.com/niveshak.iimshillong/", "isActive": true},
    {"platform": "facebook", "label": "Facebook", "url": "https://www.facebook.com/niveshak.iims/", "isActive": true},
    {"platform": "email", "label": "Email", "url": "niveshak@iimshillong.ac.in", "isActive": true}
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE 
SET social_links = EXCLUDED.social_links 
WHERE site_settings.social_links IS NULL OR jsonb_array_length(site_settings.social_links) = 0;

INSERT INTO public.site_settings (id, value) VALUES ('redemption_link', '') ON CONFLICT (id) DO NOTHING;

-- 3.2 About Us Content Singleton
INSERT INTO public.about_content (id, title, description, slides, cards, rich_content)
VALUES (
  'about',
  'About Niveshak',
  'Niveshak - The Finance and Investment Club of IIM Shillong',
  '[]'::jsonb,
  '[
    {"title": "Our Target", "description": "To cultivate financial literacy and foster investment acumen among students."},
    {"title": "Our Team", "description": "A dedicated cohort of finance enthusiasts driving research, publications, and events."},
    {"title": "Niveshak Magazine", "description": "The monthly flagship publication covering global markets, corporate finance, and economic trends."}
  ]'::jsonb,
  '[]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- 3.3 About Us Sections (e.g. About IIM Shillong & Niveshak)
INSERT INTO public.about_sections (id, title, description, cards, display_order)
SELECT 
  gen_random_uuid(),
  'About IIM Shillong & Niveshak',
  'Indian Institute of Management Shillong (IIM Shillong) is a premier business school committed to academic excellence and ethical leadership. Niveshak, the Finance and Investment Club of IIM Shillong, serves as the platform for financial discussion, market research, and student-managed investment initiatives.',
  '[
    {"title": "Academic Excellence", "description": "Fostering deep financial insights and market awareness across campus."},
    {"title": "Industry Engagement", "description": "Connecting students with finance leaders, alumni, and market experts."},
    {"title": "Student Research", "description": "Publishing monthly magazines, equity reports, and economic commentary."}
  ]'::jsonb,
  0
WHERE NOT EXISTS (SELECT 1 FROM public.about_sections);

-- 3.4 Pre-populate default trading days (252) for 2022 to 2026
INSERT INTO public.trading_days (year, days)
VALUES 
  (2022, 252),
  (2023, 252),
  (2024, 252),
  (2025, 252),
  (2026, 252)
ON CONFLICT (year) DO NOTHING;

-- 3.5 Tagline Update
UPDATE public.hero_slides
SET tagline = 'The Finance and Investment Club of IIM Shillong'
WHERE tagline = 'The Investment and Finance Club of IIM Shillong' OR tagline IS NULL;


-- =====================================================================
-- 4. DATABASE SECURITY & ROW-LEVEL SECURITY (RLS) AUDIT
-- =====================================================================

-- Enable RLS on all project tables
ALTER TABLE IF EXISTS public.hero_slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.about_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.about_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.magazines ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.nav_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.nif_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.hall_of_fame ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.redemption_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.nif_investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.trading_days ENABLE ROW LEVEL SECURITY;

-- Clean up any existing policies on public tables to prevent conflicts
DO $$ 
DECLARE
    t text;
    pol record;
BEGIN
    FOR t IN 
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
          AND table_name IN (
            'hero_slides', 'about_content', 'about_sections', 'team_members', 
            'magazines', 'events', 'nav_data', 'nif_metrics', 'site_settings', 
            'notices', 'resources', 'hall_of_fame', 'redemption_cards', 
            'nif_investments', 'trading_days'
          )
    LOOP
        FOR pol IN 
            SELECT policyname 
            FROM pg_policies 
            WHERE schemaname = 'public' 
              AND tablename = t
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.policyname, t);
        END LOOP;
    END LOOP;
END $$;

-- 4.1 PUBLIC READ-ONLY ACCESS POLICIES
CREATE POLICY "Allow public read access" ON public.hero_slides FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.about_content FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.about_sections FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.team_members FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.magazines FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.events FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.nav_data FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.nif_metrics FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.notices FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.resources FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.hall_of_fame FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.redemption_cards FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.nif_investments FOR SELECT USING (true);
CREATE POLICY "Allow public read access" ON public.trading_days FOR SELECT USING (true);

-- 4.2 SECURE ADMIN WRITE ACCESS POLICIES (TO authenticated ONLY)
CREATE POLICY "Allow admin write access" ON public.hero_slides FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.about_content FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.about_sections FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.team_members FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.magazines FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.events FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.nav_data FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.nif_metrics FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.site_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.notices FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.resources FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.hall_of_fame FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.redemption_cards FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.nif_investments FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow admin write access" ON public.trading_days FOR ALL TO authenticated USING (true) WITH CHECK (true);


-- =====================================================================
-- 5. STORAGE SETUP & STORAGE RLS POLICIES
-- =====================================================================

-- Ensure the public 'niveshak-assets' storage bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('niveshak-assets', 'niveshak-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Clean up any existing storage policies
DROP POLICY IF EXISTS "Allow public storage read" ON storage.objects;
DROP POLICY IF EXISTS "Allow admin storage insert" ON storage.objects;
DROP POLICY IF EXISTS "Allow admin storage delete" ON storage.objects;

-- Create storage bucket access policies
CREATE POLICY "Allow public storage read" ON storage.objects
  FOR SELECT USING (bucket_id = 'niveshak-assets');

CREATE POLICY "Allow admin storage insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'niveshak-assets' AND auth.role() = 'authenticated');

CREATE POLICY "Allow admin storage delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'niveshak-assets' AND auth.role() = 'authenticated');


-- =====================================================================
-- 6. REALTIME ENABLEMENT
-- =====================================================================

-- Safely add all tables to the supabase_realtime publication
DO $$
DECLARE
    tbl text;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOR tbl IN SELECT unnest(ARRAY[
            'events', 'magazines', 'notices', 'resources', 'team_members', 
            'hero_slides', 'about_sections', 'about_content', 'nav_data', 'nif_metrics', 
            'site_settings', 'hall_of_fame', 'redemption_cards', 'nif_investments', 'trading_days'
        ]) LOOP
            IF NOT EXISTS (
                SELECT 1 FROM pg_publication_tables 
                WHERE pubname = 'supabase_realtime' AND tablename = tbl
            ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
            END IF;
        END LOOP;
    END IF;
END $$;
