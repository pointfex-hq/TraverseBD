-- =====================================================================
-- TraverseBD Database Schema Migration (PostgreSQL / Supabase)
-- Version: 1.0.0
-- Reference: TraverseBD Master PRD v1.0 & Consolidated SRS v1.1
-- =====================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. DESTINATIONS TABLE
CREATE TABLE IF NOT EXISTS public.destinations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL,
    name_en TEXT NOT NULL,
    name_bn TEXT NOT NULL,
    region TEXT NOT NULL,
    short_description_en TEXT NOT NULL,
    short_description_bn TEXT NOT NULL,
    full_description_en TEXT NOT NULL,
    full_description_bn TEXT NOT NULL,
    cover_image_url TEXT NOT NULL,
    highlights TEXT[] DEFAULT '{}',
    travel_tips TEXT[] DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL,
    name_en TEXT NOT NULL,
    name_bn TEXT NOT NULL,
    description_en TEXT,
    description_bn TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PACKAGES TABLE
CREATE TABLE IF NOT EXISTS public.packages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL,
    destination_id UUID NOT NULL REFERENCES public.destinations(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    title_en TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    short_description_en TEXT NOT NULL,
    short_description_bn TEXT NOT NULL,
    full_description_en TEXT NOT NULL,
    full_description_bn TEXT NOT NULL,
    price_mode TEXT NOT NULL DEFAULT 'fixed' CHECK (price_mode IN ('fixed', 'starting_from')),
    price_bdt INT NOT NULL CHECK (price_bdt > 0),
    duration_days INT NOT NULL CHECK (duration_days > 0),
    duration_nights INT NOT NULL CHECK (duration_nights >= 0),
    cover_image_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN NOT NULL DEFAULT false,
    is_trending BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. PACKAGE IMAGES
CREATE TABLE IF NOT EXISTS public.package_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    alt_en TEXT NOT NULL DEFAULT '',
    alt_bn TEXT NOT NULL DEFAULT '',
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ITINERARY DAYS
CREATE TABLE IF NOT EXISTS public.itinerary_days (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
    day_no INT NOT NULL,
    title_en TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    description_en TEXT NOT NULL,
    description_bn TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_package_itinerary_day UNIQUE (package_id, day_no)
);

-- 6. PACKAGE ITEMS (Inclusions, Exclusions, Activities, Notes)
CREATE TABLE IF NOT EXISTS public.package_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('included', 'excluded', 'activity', 'food', 'accommodation', 'transport', 'note')),
    text_en TEXT NOT NULL,
    text_bn TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. PACKAGE DEPARTURES (Manually managed dates and seats)
CREATE TABLE IF NOT EXISTS public.package_departures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
    departure_date DATE NOT NULL,
    capacity INT NOT NULL CHECK (capacity >= 1),
    available_seats INT NOT NULL CHECK (available_seats >= 0),
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'few_seats', 'sold_out', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_available_le_capacity CHECK (available_seats <= capacity)
);

-- 8. GALLERY IMAGES
CREATE TABLE IF NOT EXISTS public.gallery_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    image_url TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'Expedition Moment',
    location TEXT NOT NULL DEFAULT 'Bangladesh',
    category TEXT NOT NULL DEFAULT 'hills' CHECK (category IN ('hills', 'coastal', 'forest', 'riverine')),
    badge TEXT NOT NULL DEFAULT 'Visual Archive',
    caption_en TEXT,
    caption_bn TEXT,
    destination_id UUID REFERENCES public.destinations(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. BLOG POSTS
CREATE TABLE IF NOT EXISTS public.blog_posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL,
    title_en TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    excerpt_en TEXT,
    excerpt_bn TEXT,
    content_en TEXT NOT NULL,
    content_bn TEXT NOT NULL,
    cover_image_url TEXT,
    destination_id UUID REFERENCES public.destinations(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    published_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. TESTIMONIALS
CREATE TABLE IF NOT EXISTS public.testimonials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    quote_en TEXT NOT NULL,
    quote_bn TEXT NOT NULL,
    rating INT CHECK (rating >= 1 AND rating <= 5),
    package_id UUID REFERENCES public.packages(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. SITE SETTINGS (Key-Value configuration for WhatsApp, Contact info, etc.)
CREATE TABLE IF NOT EXISTS public.site_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key TEXT UNIQUE NOT NULL,
    value JSONB NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. ADMIN PROFILES (Linked to Supabase Auth user id)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_user_id UUID UNIQUE NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_id UUID NOT NULL,
    action TEXT NOT NULL,
    target_entity TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- PERFORMANCE INDEXES
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_destinations_slug ON public.destinations(slug);
CREATE INDEX IF NOT EXISTS idx_destinations_status ON public.destinations(status);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_packages_slug ON public.packages(slug);
CREATE INDEX IF NOT EXISTS idx_packages_destination ON public.packages(destination_id);
CREATE INDEX IF NOT EXISTS idx_packages_category ON public.packages(category_id);
CREATE INDEX IF NOT EXISTS idx_packages_status ON public.packages(status);
CREATE INDEX IF NOT EXISTS idx_packages_price ON public.packages(price_bdt);
CREATE INDEX IF NOT EXISTS idx_package_departures_date ON public.package_departures(departure_date);
CREATE INDEX IF NOT EXISTS idx_package_departures_package ON public.package_departures(package_id);

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================================
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_departures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public can read published content
DROP POLICY IF EXISTS "Public can view published destinations" ON public.destinations;
CREATE POLICY "Public can view published destinations" ON public.destinations
    FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public can view published categories" ON public.categories;
CREATE POLICY "Public can view published categories" ON public.categories
    FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public can view published packages" ON public.packages;
CREATE POLICY "Public can view published packages" ON public.packages
    FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public can view package images" ON public.package_images;
CREATE POLICY "Public can view package images" ON public.package_images
    FOR SELECT USING (EXISTS (SELECT 1 FROM public.packages p WHERE p.id = package_images.package_id AND p.status = 'published'));

DROP POLICY IF EXISTS "Public can view itinerary days" ON public.itinerary_days;
CREATE POLICY "Public can view itinerary days" ON public.itinerary_days
    FOR SELECT USING (EXISTS (SELECT 1 FROM public.packages p WHERE p.id = itinerary_days.package_id AND p.status = 'published'));

DROP POLICY IF EXISTS "Public can view package items" ON public.package_items;
CREATE POLICY "Public can view package items" ON public.package_items
    FOR SELECT USING (EXISTS (SELECT 1 FROM public.packages p WHERE p.id = package_items.package_id AND p.status = 'published'));

DROP POLICY IF EXISTS "Public can view package departures" ON public.package_departures;
CREATE POLICY "Public can view package departures" ON public.package_departures
    FOR SELECT USING (EXISTS (SELECT 1 FROM public.packages p WHERE p.id = package_departures.package_id AND p.status = 'published'));

DROP POLICY IF EXISTS "Public can view published gallery images" ON public.gallery_images;
CREATE POLICY "Public can view published gallery images" ON public.gallery_images
    FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public can view published blog posts" ON public.blog_posts;
CREATE POLICY "Public can view published blog posts" ON public.blog_posts
    FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public can view published testimonials" ON public.testimonials;
CREATE POLICY "Public can view published testimonials" ON public.testimonials
    FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public can view site settings" ON public.site_settings;
CREATE POLICY "Public can view site settings" ON public.site_settings
    FOR SELECT USING (true);

-- =====================================================================
-- PERMISSIONS & ACCESS CONTROL (CRITICAL FOR POSTGREST / SUPABASE API)
-- =====================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;
-- =====================================================================
-- TraverseBD Seed Data Migration (Authentic Bangladesh Tourism)
-- Version: 1.0.0
-- Reference: TraverseBD Master PRD v1.0
-- =====================================================================

-- 1. SEED CATEGORIES
INSERT INTO public.categories (id, slug, name_en, name_bn, description_en, description_bn, sort_order, status)
VALUES
    ('c1111111-1111-1111-1111-111111111111', 'beach-coastal', 'Beach & Coastal', 'সমুদ্র সৈকত ও উপকূলীয়', 'Explore the world''s longest unbroken sandy sea beach and pristine marine islands.', 'বিশ্বের দীর্ঘতম অবিচ্ছিন্ন বালুকাময় সমুদ্র সৈকত এবং প্রবাল দ্বীপ অন্বেষণ করুন।', 1, 'published'),
    ('c2222222-2222-2222-2222-222222222222', 'hill-mountain', 'Hill & Mountain', 'পাহাড় ও উপত্যকা', 'Breathtaking valleys, clouds, tribal cultures, and misty mountain ranges.', 'মেঘের উপত্যকা, পাহাড়ের সবুজ সৌন্দর্য এবং পাহাড়ি সংস্কৃতির মোহময় অভিজ্ঞতা।', 2, 'published'),
    ('c3333333-3333-3333-3333-333333333333', 'forest-wildlife', 'Forest & Wildlife', 'বন ও বন্যপ্রাণী', 'Discover the Royal Bengal Tiger, mangrove labyrinths, and rainforests.', 'ম্যানগ্রোভ বনাঞ্চল, রয়েল বেঙ্গল টাইগার ও জীববৈচিত্র্যের রোমাঞ্চকর জগৎ।', 3, 'published'),
    ('c4444444-4444-4444-4444-444444444444', 'heritage-culture', 'Heritage & Culture', 'ঐতিহ্য ও সংস্কৃতি', 'Centuries-old archaeological wonders, historic mosques, and tea heritage.', 'প্রাচীন প্রত্নতাত্ত্বিক নিদর্শন, ঐতিহাসিক স্থাপত্য এবং চা-বাগান সংস্কৃতি।', 4, 'published')
ON CONFLICT (slug) DO NOTHING;

-- 2. SEED DESTINATIONS
INSERT INTO public.destinations (id, slug, name_en, name_bn, region, short_description_en, short_description_bn, full_description_en, full_description_bn, cover_image_url, highlights, travel_tips, status, is_featured)
VALUES
    (
        'd1111111-1111-1111-1111-111111111111',
        'coxs-bazar',
        'Cox''s Bazar',
        'কক্সবাজার',
        'Chattogram Division',
        'The world''s longest natural unbroken sea beach stretching over 120 kilometers.',
        '১২০ কিলোমিটার বিস্তৃত বিশ্বের দীর্ঘতম প্রাকৃতিক বালুকাময় সমুদ্র সৈকত।',
        'Cox''s Bazar is the tourism capital of Bangladesh, famous for its magnificent sea beach, stunning sunsets at Laboni and Kolatoli, Marine Drive drives, and Himchari waterfalls.',
        'কক্সবাজার বাংলাদেশের প্রধান পর্যটন কেন্দ্র, যা এর অন্তহীন সৈকত, লাবণী ও কলাতলী পয়েন্টের সূর্যাস্ত, চোখ জুড়ানো মেরিন ড্রাইভ এবং হিমছড়ি ঝর্ণার জন্য বিশ্বখ্যাত।',
        'https://images.unsplash.com/photo-1596895111956-bf1cf0599ce5?q=80&w=1200&auto=format&fit=crop',
        ARRAY['120km unbroken sea beach', 'Scenic Marine Drive route', 'Himchari National Park', 'Inani Coral Stone Beach'],
        ARRAY['Avoid swimming during high tide warning flags', 'Book eco-resorts near Inani for quieter surroundings'],
        'published',
        true
    ),
    (
        'd2222222-2222-2222-2222-222222222222',
        'sajek-valley',
        'Sajek Valley',
        'সাজেক ভ্যালি',
        'Rangamati Hill District',
        'Known as the Roof of Rangamati, where clouds float gently through the cottages.',
        'মেঘের উপত্যকা হিসেবে পরিচিত, যেখানে তুলোর মতো মেঘ কটেজের বারান্দায় ভেসে বেড়ায়।',
        'Located deep within the lush green hills of the Chittagong Hill Tracts, Sajek Valley sits at an elevation of 1,800 feet above sea level. It offers sweeping panoramic views of the hills and valleys of Mizoram.',
        'রাঙ্গামাটির বাঘাইছড়ি উপজেলায় অবস্থিত সাজেক ভ্যালি সমুদ্রপৃষ্ঠ থেকে প্রায় ১,৮০০ ফুট উঁচুতে। এখানকার কাঠের কটেজে বসে মেঘ ছুঁয়ে দেখার অনুভূতি অতুলনীয়।',
        'https://images.unsplash.com/photo-1628178122971-45607ef3c428?q=80&w=1200&auto=format&fit=crop',
        ARRAY['Konglak Para highest peak', 'Sunrise above cloud blanket', 'Helipad sunset view', 'Authentic Bamboo Chicken'],
        ARRAY['Travel in Chander Gari army security escorts on time', 'Carry adequate cash as network and ATM services are limited'],
        'published',
        true
    ),
    (
        'd3333333-3333-3333-3333-333333333333',
        'sreemangal-sylhet',
        'Sreemangal & Sylhet',
        'শ্রীমঙ্গল ও সিলেট',
        'Sylhet Division',
        'The tea capital of Bangladesh surrounded by lush green tea estates and wetlands.',
        'সবুজ চা-বাগান, রাতারগুল সোয়াম্প ফরেস্ট ও প্রাকৃতিক ঝর্ণার নৈসর্গিক ভূমি।',
        'Sreemangal is known as the tea capital of Bangladesh, boasting terraced green hills, Lawachara National Park rainforest, Madhabpur Lake, and rich birdlife.',
        'শ্রীমঙ্গল বাংলাদেশের চায়ের রাজধানী। এখানে রয়েছে মাইলের পর মাইল বিস্তৃত সবুজ চা-বাগান, লাউয়াছড়া রেইনফরেস্ট, মাধবপুর লেক এবং বিখ্যাত সাত রঙের চা।',
        'https://images.unsplash.com/photo-1598890777032-bde13fbe3493?q=80&w=1200&auto=format&fit=crop',
        ARRAY['Endless green tea garden estates', 'Lawachara Rainforest trail', 'Ratargul Freshwater Swamp Forest', 'Traditional 7-layer tea experience'],
        ARRAY['Hire a registered local guide for deep jungle trails in Lawachara', 'Early morning is best for bird watching'],
        'published',
        true
    ),
    (
        'd4444444-4444-4444-4444-444444444444',
        'sundarbans',
        'Sundarbans Mangrove Forest',
        'সুন্দরবন ম্যানগ্রোভ বন',
        'Khulna Division',
        'The world''s largest tidal halophytic mangrove forest and UNESCO World Heritage site.',
        'ইউনেস্কো বিশ্ব ঐতিহ্যবাহী বিশ্বের বৃহত্তম ম্যানগ্রোভ বন ও রয়েল বেঙ্গল টাইগারের আবাসস্থল।',
        'The Sundarbans delta spans rivers, creeks, and estuaries teeming with spotted deer, estuarine crocodiles, river dolphins, and the majestic Bengal tiger.',
        'সুন্দরবন পৃথিবীর বৃহত্তম শ্বাসমূলীয় বন। নদী ও খালের আঁকাবাঁকা পথে বিলাসবহুল জাহাজে ঘুরে বুনো হরিণ, বানর, কুমির আর রয়েল বেঙ্গল টাইগারের পদচিহ্ন দেখার অনন্য অভিজ্ঞতা।',
        'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?q=80&w=1200&auto=format&fit=crop',
        ARRAY['Kotka Wildlife Sanctuary', 'Harbaria Eco-tourism Center', 'Karamjal crocodile breeding center', 'Forest boat safari through narrow canals'],
        ARRAY['Always stay with armed forest guards during land walks', 'Choose eco-cruises with sound-dampened engines'],
        'published',
        false
    )
ON CONFLICT (slug) DO NOTHING;

-- 3. SEED PACKAGES
INSERT INTO public.packages (
    id, slug, destination_id, category_id,
    title_en, title_bn,
    short_description_en, short_description_bn,
    full_description_en, full_description_bn,
    price_mode, price_bdt, duration_days, duration_nights,
    cover_image_url, status, is_featured, is_trending
)
VALUES
    (
        'a1111111-1111-1111-1111-111111111111',
        'coxs-bazar-coastal-retreat',
        'd1111111-1111-1111-1111-111111111111',
        'c1111111-1111-1111-1111-111111111111',
        'Cox''s Bazar Luxury Beach Retreat',
        'কক্সবাজার লাক্সারি বিচ রিট্রিট',
        'Experience 3 days and 2 nights of coastal serenity with sea-view resort accommodation.',
        '৩ দিন ২ রাতের সমুদ্র দর্শন, মেরিন ড্রাইভ ভ্রমণ এবং ইনানী প্রবাল সৈকতের রিলাক্সিং ট্যুর।',
        'Unwind along the golden sands of Cox''s Bazar. This package includes premium resort stay, open-air Jeep drive along the Marine Drive, fresh seafood dinners, and visit to Inani coral beach and Himchari national park.',
        'কক্সবাজারের সোনালী বালুকাবেলায় ৩ দিন ২ রাতের আনন্দময় ছুটি। বিলাসবহুল রিসোর্টে থাকার ব্যবস্থা, মেরিন ড্রাইভে খোলা জিপে রোমাঞ্চকর রাইড এবং ইনানী সৈকত ভ্রমণ অন্তর্ভুক্ত।',
        'fixed',
        8500,
        3,
        2,
        'https://images.unsplash.com/photo-1596895111956-bf1cf0599ce5?q=80&w=1200&auto=format&fit=crop',
        'published',
        true,
        true
    ),
    (
        'a2222222-2222-2222-2222-222222222222',
        'sajek-valley-cloud-expedition',
        'd2222222-2222-2222-2222-222222222222',
        'c2222222-2222-2222-2222-222222222222',
        'Sajek Valley Cloud Expedition',
        'সাজেক ভ্যালি ক্লাউড এক্সপিডিশন',
        'Touch the clouds from wooden hill-resort cottages with scenic Chander Gari jeep rides.',
        'পাহাড়ের কটেজে মেঘের মেলা, চাঁদের গাড়িতে পাহাড়ি রোমাঞ্চ এবং কংলাক পাহাড়ের চূড়া ভ্রমণ।',
        'Travel high into the mountains of Sajek. Catch the mesmerizing morning sea of clouds from your private balcony, trek up to Konglak Para, and enjoy authentic tribal delicacies.',
        'মেঘের দেশ সাজেকে ৩ দিন ২ রাতের অবিস্মরণীয় ট্রিপ। কটেজের বারান্দা থেকে মেঘের সমুদ্র দেখা, পাহাড়ি চাঁদের গাড়ির রোমাঞ্চ এবং ব্যাম্বু চিকেনের স্বাদ গ্রহণ।',
        'starting_from',
        7500,
        3,
        2,
        'https://images.unsplash.com/photo-1628178122971-45607ef3c428?q=80&w=1200&auto=format&fit=crop',
        'published',
        true,
        true
    ),
    (
        'a3333333-3333-3333-3333-333333333333',
        'sreemangal-tea-garden-escape',
        'd3333333-3333-3333-3333-333333333333',
        'c4444444-4444-4444-4444-444444444444',
        'Sreemangal Tea Garden Escape',
        'শ্রীমঙ্গল গ্রিন টি গার্ডেন এস্কেপ',
        'A refreshing 2-day nature getaway through tea estates and rainforest trails.',
        'চা বাগানের সবুজ গালিচায় ২ দিন ১ রাতের প্রশান্তিময় ছুটি ও লাউয়াছড়া বনাঞ্চল ভ্রমণ।',
        'Explore scenic tea estates, walk through the Lawachara national rainforest canopy, and savor legendary 7-color tea in Sreemangal.',
        'সবুজ প্রকৃতির মাঝে নিজেকে রিফ্রেশ করার জন্য পারফেক্ট ২ দিন ১ রাতের ট্যুর। চা বাগান, মাধবপুর লেক ও লাউয়াছড়া জাতীয় উদ্যান দর্শন।',
        'fixed',
        5200,
        2,
        1,
        'https://images.unsplash.com/photo-1598890777032-bde13fbe3493?q=80&w=1200&auto=format&fit=crop',
        'published',
        false,
        false
    )
ON CONFLICT (slug) DO NOTHING;

-- 4. SEED ITINERARY DAYS FOR COX''S BAZAR PACKAGE
INSERT INTO public.itinerary_days (package_id, day_no, title_en, title_bn, description_en, description_bn)
VALUES
    (
        'a1111111-1111-1111-1111-111111111111',
        1,
        'Arrival & Sunset at Laboni Beach',
        'আগমন ও লাবণী বিচে সূর্যাস্ত',
        'Check into resort, refresh, and spend the evening enjoying the breathtaking ocean sunset and beach snacks.',
        'রিসোর্টে চেক-ইন ও বিশ্রাম শেষে বিকেলে সমুদ্র সৈকতে সময় কাটানো এবং সূর্যাস্ত উপভোগ।'
    ),
    (
        'a1111111-1111-1111-1111-111111111111',
        2,
        'Marine Drive & Inani Coral Beach',
        'মেরিন ড্রাইভ ও ইনানী প্রবাল সৈকত',
        'Exhilarating open-air Jeep drive along the world-famous Marine Drive road, visiting Himchari waterfalls and Inani beach.',
        'খোলা জিপে মেরিন ড্রাইভ রোড ভ্রমণ, হিমছড়ি পাহাড় ও ঝর্ণা এবং ইনানী কোরাল বিচের প্রাকৃতিক রূপ দর্শন।'
    ),
    (
        'a1111111-1111-1111-1111-111111111111',
        3,
        'Local Crafts & Return Journey',
        'বার্মিজ মার্কেট শপিং ও বিদায়',
        'Visit the traditional Burmese market for dry fruits and local handicrafts before departing.',
        'সকালের নাস্তা শেষে বার্মিজ মার্কেটে স্থানীয় স্যুভেনির কেনাকাটা এবং ঢাকার উদ্দেশ্যে যাত্রা।'
    )
ON CONFLICT (package_id, day_no) DO NOTHING;

-- 5. SEED PACKAGE ITEMS (Inclusions, Exclusions, Notes)
INSERT INTO public.package_items (package_id, type, text_en, text_bn, sort_order)
VALUES
    ('a1111111-1111-1111-1111-111111111111', 'included', '2 Nights 3-star AC sea-facing resort accommodation', '৩ তারকা বিশিষ্ট সি-ভিউ রিসোর্টে ২ রাত থাকার ব্যবস্থা', 1),
    ('a1111111-1111-1111-1111-111111111111', 'included', 'Daily buffet breakfast at resort', 'রিসোর্টে প্রতিদিনের বুফে ব্রেকফাস্ট', 2),
    ('a1111111-1111-1111-1111-111111111111', 'included', 'Reserved open Jeep for Marine Drive and Inani excursion', 'মেরিন ড্রাইভ ও ইনানী ভ্রমণের জন্য রিজার্ভ খোলা জিপ', 3),
    ('a1111111-1111-1111-1111-111111111111', 'excluded', 'Dhaka-Cox''s Bazar intercity bus or airfare', 'ঢাকা-কক্সবাজার যাতায়াত বাস বা বিমান ভাড়া', 1),
    ('a1111111-1111-1111-1111-111111111111', 'excluded', 'Personal shopping and extra room charges', 'ব্যক্তিগত কেনাকাটা ও অতিরিক্ত রুম চার্জ', 2),
    ('a1111111-1111-1111-1111-111111111111', 'note', 'Carry national ID card or passport copy for resort registration.', 'রিসোর্ট রেজিস্ট্রেশনের জন্য জাতীয় পরিচয়পত্র বা পাসপোর্টের কপি সঙ্গে রাখুন।', 1)
ON CONFLICT DO NOTHING;

-- 6. SEED PACKAGE DEPARTURES (Informational seat counts)
INSERT INTO public.package_departures (package_id, departure_date, capacity, available_seats, status)
VALUES
    ('a1111111-1111-1111-1111-111111111111', '2026-12-05', 20, 8, 'available'),
    ('a1111111-1111-1111-1111-111111111111', '2026-12-12', 20, 3, 'few_seats'),
    ('a1111111-1111-1111-1111-111111111111', '2026-12-19', 20, 0, 'sold_out'),
    ('a2222222-2222-2222-2222-222222222222', '2026-12-08', 14, 6, 'available'),
    ('a2222222-2222-2222-2222-222222222222', '2026-12-15', 14, 2, 'few_seats')
ON CONFLICT DO NOTHING;

-- 7. SEED SITE SETTINGS
INSERT INTO public.site_settings (key, value, description)
VALUES
    ('contact_info', '{"phone": "+8801700000000", "email": "info@traversebd.com", "address": "Banani, Dhaka, Bangladesh"}'::jsonb, 'Official contact phone, email and office address'),
    ('whatsapp_config', '{"number": "8801700000000", "default_message_en": "Hello TraverseBD, I want to inquire about a tour package.", "default_message_bn": "নমস্কার TraverseBD, আমি একটি ট্যুর প্যাকেজ সম্পর্কে জানতে চাচ্ছি।"}'::jsonb, 'WhatsApp click-to-chat configuration'),
    ('social_links', '{"facebook": "https://facebook.com/traversebd", "instagram": "https://instagram.com/traversebd", "youtube": "https://youtube.com/@traversebd"}'::jsonb, 'Official social media handles')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- 8. SEED GALLERY IMAGES
INSERT INTO public.gallery_images (image_url, title, location, category, badge, status, sort_order)
VALUES
    ('https://lh3.googleusercontent.com/aida-public/AB6AXuASAT_2ttF1EyaMdO--79s3RjFjm94mRlfHKISQfnmq7WWHgd9o0iMtg-lpW3CQf3X4qHxoeLfrJ0_bHiTuNZBmmTLQH4GYjq5-AMJNJCs_N0zhOWzHZ3UCV5iD3rOcbuyjcmEUFlAMkmL3MP0fg_7iBhHCU_AYFzLfY93y9QOA478jwkysmnbF_JFun5dOJ3FsnnFL0ZqH33k1UD6PpnqZlYuJpO4ms9QR2UvF6RS8', 'Sea of Morning Clouds', 'Sajek Valley, Rangamati', 'hills', 'Sunrise Expedition', 'published', 1),
    ('https://lh3.googleusercontent.com/aida-public/AB6AXuCronGxuKPy8fONsNSjrm3agcaahqrCdxUKpcuQ9p2biYutpSedPOJNqDpSXBlUiwe8VjJcsv8UJL4DvQ-mYIuuT37S-S_uom6eKXCcP3_RUO7-PkEs8n7nxyyva_VilQGjM4BW9k5m4tXRPv5yl0tzTLsTGTFgEFvROSEQR8NBmOkOsFShNx2LGobEiJR6lVJb5Lagagdb8JPdutMtfE24oY8Aw_5N80NaOn1OcTQq', 'Azure Waters & Timber Dinghies', 'Saint Martin Island', 'coastal', 'Coral Shoreline', 'published', 2),
    ('https://lh3.googleusercontent.com/aida-public/AB6AXuD3ltl9s44tZznBR-chQOfzFdlgvz929W8Mv59Lbl7Py1Lr7y6LCvHCfN74TcFjXFUBcWwD7cC4m3HSQ4_xEnvfNGnuYoKEHwy3V1VVL983K7o90EC8kicT3vgAjNbG0mzqFhjISDf2YA_tADVLiqQO6B6_p1PtCtTtM3baPuWe4GiI0YxU0NxOmvoPCiMQdozpgA9V9qywzFe3wycNheWw-0EuOtV_0cDtoW9qivz3', 'Mist on the Mangrove Shore', 'Sundarbans Tiger Reserve', 'forest', 'UNESCO Heritage', 'published', 3),
    ('https://lh3.googleusercontent.com/aida-public/AB6AXuBgEKe7tppNfuh1Sbs_v49LQUwlZwoKAX8vUxsYFWIcShtRYia_8P1Ki3u2uJS8yffGLXVgIAwHoAI-X8wBuSbFGQiJM2pa1gtnOSMmSky2KIp46083ecfUbo3AxfnAgytdqp2LsiDq8GB_BBjiSokFAUHsv9Gdl2BYNkMBbvpMaSCI6Xp7lA7qD8BZfX1tZL1hc_Vmb_DsUuNvcg0_MCxAMbCE-uP56rZUoElqAYnY', 'The Emerald Mirror Basin', 'Sreemangal Tea Estates', 'forest', 'Rainforest Sanctuary', 'published', 4),
    ('https://lh3.googleusercontent.com/aida-public/AB6AXuA6huiY8lX9w1C9yO5XBiGgO1CWKPEfVUrBm8r6qyQesxRdLfkwzcwTay-PFK2g2wD_sHypnN564FYc_kfj56-lif3zKx-r8id6NrEqUpuQ-ci3QpZj7xxweV4mzyhz4Jj_U6XftXBB_ifB7KN7x_4glcXyjnKWnKhFpUbC7rTVxmHLwLdRZVo4yPh5rstrLYarY2eNJhESXJ3NAcmc-077CWNpUhnxxXpWrxO2gG2v', 'Twilight Coral Outcrops', 'Inani Beach, Cox’s Bazar', 'coastal', 'Marine Horizon', 'published', 5),
    ('https://lh3.googleusercontent.com/aida-public/AB6AXuCHXu_sxkrQ5bg4x1PXJ4JLV4lLgom0g5DvHdfP9yvwko07yQ9a7Wn-cUykN_mJcwxbiyz_S4VGuo3N8neE5rIirRnyxd_cmVuuwHrE0kNRRhfnnQSEXrd-p8mcULbcgYEZ034fPPbyIIDJefWHvjQ7CisFSJFKhsTloL_55mnBOevlYtgMjyqO3MsYKVPZNSnQi8Kx6Z_P12Dbore6hemqSV6RRpFUcz3ld6rMe52Z', 'Jungle Falls of Amiakhum', 'Thanchi, Bandarban', 'hills', 'Wild Trek', 'published', 6)
ON CONFLICT DO NOTHING;
-- =====================================================================
-- TraverseBD Rich Real-World Production Test Dataset
-- Version: 1.1.0
-- Adds comprehensive, realistic Bangladesh travel packages, itineraries,
-- inclusions, departures, and gallery photos into Supabase PostgreSQL.
-- =====================================================================

-- 1. SEED ADDITIONAL PREMIER DESTINATIONS
INSERT INTO public.destinations (
    id, slug, name_en, name_bn, region,
    short_description_en, short_description_bn,
    full_description_en, full_description_bn,
    cover_image_url, highlights, travel_tips, status, is_featured
)
VALUES
    (
        'd5555555-5555-5555-5555-555555555555',
        'saint-martins-island',
        'Saint Martin''s Island',
        'সেন্ট মার্টিন প্রবাল দ্বীপ',
        'Bay of Bengal, Cox''s Bazar',
        'The only coral island of Bangladesh with crystal clear azure waters, coconut groves, and Chera Dwip.',
        'বাংলাদেশের একমাত্র প্রবাল দ্বীপ, যেখানে রয়েছে নীল জলরাশি, নারিকেল বাগান ও ছেঁড়া দ্বীপের প্রবাল প্রাচীর।',
        'Saint Martin''s Island is a small coral paradise in the northeastern part of the Bay of Bengal. Surrounded by coral reefs, living marine life, and tranquil coconut groves, it offers unforgettable sunset strolls, fresh seafood, and boat journeys to Chera Dwip.',
        'সেন্ট মার্টিন বাংলাদেশের একমাত্র প্রবাল দ্বীপ। স্বচ্ছ নীল পানি, প্রবাল পাথরের প্রাকৃতিক প্রাচীর, সাইকেল রাইড এবং সামুদ্রিক মাছের বারবিকিউ উপভোগ করার এক অনন্য স্বর্গরাজ্য।',
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop',
        ARRAY['Chera Dwip Coral Reef', 'West Beach Sunset Walk', 'Fresh Crab & Lobster Seafood', 'Cycling across the Island'],
        ARRAY['Pre-book ship tickets in peak winter season', 'Respect marine life and avoid stepping on live corals'],
        'published',
        true
    ),
    (
        'd6666666-6666-6666-6666-666666666666',
        'bandarban',
        'Bandarban Hill Tracts',
        'বান্দরবান পার্বত্য জেলা',
        'Chattogram Division',
        'Majestic mountain summits, cloud-kissed peaks, roaring waterfalls, and rich tribal heritage.',
        'উঁচু পাহাড়ের চূড়া, মেঘের আনাগোনা, খরস্রোতা পাহাড়ি ঝর্ণা এবং সমৃদ্ধ পাহাড়ি সংস্কৃতির লীলাভূমি।',
        'Bandarban is the trekking and adventure capital of Bangladesh. Home to the highest peaks including Keokradong and Saka Haphong, breathtaking viewpoints like Nilgiri and Nilachal, and roaring cascades like Nafakhum and Amiakhum.',
        'রোমাঞ্চপ্রেমীদের জন্য বান্দরবান এক অনন্য গন্তব্য। নীলগিরির মেঘের সমুদ্র, নাফাকুম জলপ্রপাত, বগা লেক এবং মারমা, বম, মুরং ক্ষুদ্র নৃগোষ্ঠীর ঐতিহ্যবাহী জীবনধারা মুগ্ধ করার মতো।',
        'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=1200&auto=format&fit=crop',
        ARRAY['Nilgiri Cloud Viewpoint', 'Nafakhum Waterfall Trek', 'Boga Lake & Keokradong Peak', 'Buddha Dhatu Jadi Golden Temple'],
        ARRAY['Hire registered tribal guides for mountain hikes', 'Carry national ID for military security checkpoints'],
        'published',
        true
    ),
    (
        'd7777777-7777-7777-7777-777777777777',
        'kuakata',
        'Kuakata Coastal Beach',
        'কুয়াকাটা সাগরকন্যা',
        'Barisal Division',
        'The Daughter of the Sea where you can witness both unobstructed sunrise and sunset over the Bay of Bengal.',
        'একই সৈকত থেকে সূর্যোদয় ও সূর্যাস্ত দেখার অপূর্ব বেলাভূমি এবং লাল কাঁকড়ার দ্বীপ।',
        'Kuakata is a panoramic coastal haven in southern Bangladesh. Renowned for its unique vantage point where travelers can gaze upon sunrise and sunset over the Bay of Bengal, visit ancient Rakhine Buddhist temples, and explore the Gangamati mangrove forest.',
        'কুয়াকাটা সৈকতের প্রধান আকর্ষণ একই স্থান থেকে সূর্যোদয় ও সূর্যাস্ত দর্শন। এছাড়া রাখাইন পল্লী, শতবর্ষী বৌদ্ধ মন্দির এবং লেম্বুর বনের মোহনা ভ্রমণ অনন্য অভিজ্ঞতা প্রদান করে।',
        'https://images.unsplash.com/photo-1510414842594-a61752afb394?q=80&w=1200&auto=format&fit=crop',
        ARRAY['Panoramic Sunrise & Sunset vantage', 'Gangamati Mangrove Forest', 'Rakhine Women Weaving Village', 'Red Crab Island Excursion'],
        ARRAY['Wake up at 5:00 AM for sunrise viewing at Gangamati point', 'Try fresh grilled Hilsa at beach shacks'],
        'published',
        true
    )
ON CONFLICT (slug) DO UPDATE SET
    highlights = EXCLUDED.highlights,
    travel_tips = EXCLUDED.travel_tips;

-- 2. SEED REAL PREMIER TOUR PACKAGES
INSERT INTO public.packages (
    id, slug, destination_id, category_id,
    title_en, title_bn,
    short_description_en, short_description_bn,
    full_description_en, full_description_bn,
    price_mode, price_bdt, duration_days, duration_nights,
    cover_image_url, status, is_featured, is_trending
)
VALUES
    (
        'a4444444-4444-4444-4444-444444444444',
        'saint-martin-coral-cruise',
        'd5555555-5555-5555-5555-555555555555',
        'c1111111-1111-1111-1111-111111111111',
        'Saint Martin Coral Island & Chera Dwip Expedition',
        'সেন্ট মার্টিন প্রবাল দ্বীপ ও ছেঁড়া দ্বীপ এক্সপিডিশন',
        '3 Days 2 Nights luxury sea cruise with eco-resort stay and speedboat tour to Chera Dwip.',
        '৩ দিন ২ রাতের লাক্সারি সি-ক্রুজ, সি-ভিউ ইকো-রিসোর্ট এবং স্পিডবোটে ছেঁড়া দ্বীপ অভিযান।',
        'Immerse in the azure wonders of Bangladesh''s only coral island. Includes cruise ship voyage, oceanfront eco-cottage accommodation, fresh crab and fish BBQ dinner, snorkeling gear, and guided Chera Dwip exploration.',
        'সেন্ট মার্টিনের নীল পানিতে ৩ দিন ২ রাতের স্বপ্নিল অবকাশ। বিলাসবহুল জাহাজের টিকিট, সৈকত সংলগ্ন রিসোর্টে রাত্রিযাপন, তাজা সামুদ্রিক মাছের বারবিকিউ এবং ছেঁড়া দ্বীপে স্পিডবোট রাইড অন্তর্ভুক্ত।',
        'fixed',
        8500,
        3,
        2,
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop',
        'published',
        true,
        true
    ),
    (
        'a5555555-5555-5555-5555-555555555555',
        'bandarban-nilgiri-peak',
        'd6666666-6666-6666-6666-666666666666',
        'c2222222-2222-2222-2222-222222222222',
        'Bandarban Wilderness & Nilgiri Summit Trek',
        'বান্দরবান ওয়াইল্ডারনেস ও নীলগিরি সামিট ট্রেক',
        '4 Days 3 Nights high-altitude adventure across Nilgiri clouds, Chander Gari jeep trails, and Nafakhum falls.',
        '৪ দিন ৩ রাতের মেঘের চূড়া ভ্রমণ, চাঁদের গাড়িতে পাহাড়ি ট্রেইল এবং নাফাকুম জলপ্রপাত ট্র্যাকিং।',
        'Conquer the highest mountain roads in Bangladesh. Ride open-top 4x4 Chander Gari to the Nilgiri clouds, trek down to scenic tribal hamlets, cross Remakri river rapids, and savor authentic indigenous bamboo chicken.',
        'বান্দরবানের সবচেয়ে রোমাঞ্চকর ৪ দিনের এক্সপিডিশন। নীলগিরির চূড়ায় মেঘ স্পর্শ করা, চাঁদের গাড়িতে পাহাড়ি রাইড, রেমাক্রি নদীতে ইঞ্জিন নৌকার রোমাঞ্চ এবং ক্ষুদ্র নৃগোষ্ঠীর আতিথেয়তা গ্রহণ।',
        'fixed',
        11500,
        4,
        3,
        'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=1200&auto=format&fit=crop',
        'published',
        true,
        true
    ),
    (
        'a6666666-6666-6666-6666-666666666666',
        'sylhet-ratargul-tanguar-haor',
        'd3333333-3333-3333-3333-333333333333',
        'c4444444-4444-4444-4444-444444444444',
        'Tanguar Haor & Shimul Bagan Premium Houseboat Cruise',
        'টাঙ্গুয়ার হাওর ও শিমুল বাগান প্রিমিয়াম হাউসবোট ক্রুজ',
        '2 Days 2 Nights luxury traditional wooden houseboat stay with live Haor fish feasts and crystal waters.',
        '২ দিন ২ রাতের কাঠের বিলাসবহুল হাউসবোট ক্রুজ, তাজা হাওরের মাছের ভোজ এবং নীলাদ্রি লেক ভ্রমণ।',
        'Glide through the vast shimmering waters of Tanguar Haor on a private wooden luxury houseboat. Visit the emerald green Niladri Lake, Shimul Bagan red flower fields, and pristine clear Jadukata river streams.',
        'টাঙ্গুয়ার হাওরের বিশাল জলরাশির বুকে বিলাসবহুল হাউসবোটে ২ দিনের জাদুকরী যাত্রা। এসি কেবিন, হাওরের হাঁস ও তাজা মাছের লোভনীয় খাবার, নীলাদ্রি লেকে কায়াকিং এবং যাদুকাটা নদীর স্বচ্ছ পানি উপভোগ।',
        'starting_from',
        9500,
        2,
        2,
        'https://images.unsplash.com/photo-1598890777032-bde13fbe3493?q=80&w=1200&auto=format&fit=crop',
        'published',
        true,
        false
    ),
    (
        'a7777777-7777-7777-7777-777777777777',
        'sundarbans-deep-mangrove-safari',
        'd4444444-4444-4444-4444-444444444444',
        'c3333333-3333-3333-3333-333333333333',
        'Sundarbans Royal Bengal Expedition & Kotka Wildlife Haven',
        'সুন্দরবন রয়্যাল বেঙ্গল এক্সপিডিশন ও কটকা ওয়াইল্ডলাইফ',
        '3 Days 3 Nights premium tourist ship cruise into deep UNESCO mangrove creeks with armed guard escorts.',
        '৩ দিন ৩ রাতের এসি ট্যুরিস্ট জাহাজে গভীর সুন্দরবন ভ্রমণ, হরিণের অভয়ারণ্য এবং ক্যানেল ক্রুজ।',
        'Venture into the heart of the world''s largest mangrove wilderness. Guided by certified naturalists and armed forest guards, explore Kotka sanctuary, track Bengal tiger paw prints on muddy shores, and canoe quietly at dawn.',
        'পৃথিবীর বৃহত্তম ম্যানগ্রোভ অরণ্যে ৩ দিনের অবিস্মরণীয় সাফারি। বিলাসবহুল ক্রুজ জাহাজে থাকা-খাওয়া, কটকা অভয়ারণ্যে শত শত হরিণের বিচরণ দেখা, জামতলী সমুদ্র সৈকত এবং ভোরবেলায় নীরব ক্যানেলে বোট ট্রিপ।',
        'fixed',
        14000,
        3,
        3,
        'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?q=80&w=1200&auto=format&fit=crop',
        'published',
        true,
        true
    ),
    (
        'a8888888-8888-8888-8888-888888888888',
        'kuakata-panoramic-beach-retreat',
        'd7777777-7777-7777-7777-777777777777',
        'c1111111-1111-1111-1111-111111111111',
        'Kuakata Sunrise & Sunset Coastal Retreat',
        'কুয়াকাটা সানরাইজ ও সানসেট কোস্টাল রিট্রিট',
        '3 Days 2 Nights beach retreat with Red Crab Island boat excursion and fresh grilled seafood.',
        '৩ দিন ২ রাতের সাগরকন্যা কুয়াকাটা ট্যুর, লাল কাঁকড়ার দ্বীপ ও রাখাইন পল্লী দর্শন।',
        'Experience the magical coastline of Kuakata. Watch the sun rise and dip into the Bay of Bengal, explore Gangamati mangrove eco-forest, visit ancient Rakhine Buddhist wells, and taste hot grilled seafood by the beach.',
        'কুয়াকাটায় ৩ দিন ২ রাতের রিলাক্সিং সমুদ্র ভ্রমণ। সূর্যোদয় ও সূর্যাস্ত দেখা, লাল কাঁকড়ার চরে বাইক রাইড, ঝাউবন ও শুঁটকি পল্লী পরিদর্শন।',
        'starting_from',
        7200,
        3,
        2,
        'https://images.unsplash.com/photo-1510414842594-a61752afb394?q=80&w=1200&auto=format&fit=crop',
        'published',
        false,
        false
    )
ON CONFLICT (slug) DO UPDATE SET
    price_bdt = EXCLUDED.price_bdt,
    status = EXCLUDED.status;

-- 3. SEED ITINERARY DAYS FOR NEW PACKAGES
INSERT INTO public.itinerary_days (package_id, day_no, title_en, title_bn, description_en, description_bn)
VALUES
    -- Saint Martin Package
    ('a4444444-4444-4444-4444-444444444444', 1, 'Sea Cruise to Saint Martin & West Beach Sunset', 'জাহাজে সেন্ট মার্টিন যাত্রা ও পশ্চিম সৈকতে সূর্যাস্ত', 'Board the cruise vessel at Teknaf/Inani, arrive at Saint Martin by noon, check-in to beach cottage, and enjoy glowing sunset with coconut water.', 'সকালে বিলাসবহুল জাহাজে যাত্রা, দুপুরে দ্বীপে পৌঁছে কটেজে চেক-ইন এবং বিকেলে পশ্চিম সৈকতে সূর্যাস্ত উপভোগ।'),
    ('a4444444-4444-4444-4444-444444444444', 2, 'Speedboat to Chera Dwip & Coral Reef Exploration', 'স্পিডবোটে ছেঁড়া দ্বীপ ভ্রমণ ও প্রবাল দর্শন', 'Early morning speedboat cruise to Chera Dwip, walk across volcanic coral formations, snorkel in shallow waters, and enjoy beach BBQ dinner.', 'সকালে স্পিডবোটে ছেঁড়া দ্বীপে রোমাঞ্চকর ভ্রমণ, জীবন্ত প্রবাল দর্শন এবং সন্ধ্যায় সৈকতে লাইভ ফিশ বারবিকিউ পার্টি।'),
    ('a4444444-4444-4444-4444-444444444444', 3, 'Island Cycling & Return Cruise', 'দ্বীপ পরিক্রমা ও ফিরতি ক্রুজ', 'Bicycle ride around the coastal perimeter, souvenir shopping for dried fish and shells, and boarding the afternoon return cruise.', 'সকালে সাইকেলে নারিকেল জিঞ্জিরা ঘুরে দেখা, স্যুভেনির কেনাকাটা এবং বিকেলে ফিরতি জাহাজে যাত্রা।'),

    -- Bandarban Package
    ('a5555555-5555-5555-5555-555555555555', 1, 'Chander Gari Journey to Nilgiri Cloud Resort', 'চাঁদের গাড়িতে নীলগিরি মেঘের রাজ্যে যাত্রা', 'Board open 4x4 Chander Gari from Bandarban town, climb up winding hill roads to Nilgiri 2200ft viewpoint, and stay among drifting clouds.', 'বান্দরবান শহর থেকে খোলা চাঁদের গাড়িতে পাহাড় বেয়ে ২,২০০ ফুট উঁচুতে নীলগিরি কটেজে চেক-ইন ও মেঘের ছোয়া।'),
    ('a5555555-5555-5555-5555-555555555555', 2, 'Remakri Riverboat & Nafakhum Waterfall Hike', 'রেমাক্রি নদী ও নাফাকুম ঝর্ণা ট্র্যাকিং', 'Boat cruise along scenic Sangu river to Remakri, followed by an exhilarating 2-hour jungle trek to the roaring Nafakhum waterfall.', 'সাঙ্গু নদীতে ইঞ্জিন নৌকায় রেমাক্রি যাত্রা এবং গভীর জঙ্গলের ট্রেইল ধরে নাফাকুম জলপ্রপাতে ট্রেকিং।'),
    ('a5555555-5555-5555-5555-555555555555', 3, 'Boga Lake & Indigenous Tribal Culture', 'বগা লেক ও মারমা নৃগোষ্ঠীর পল্লী পরিদর্শন', 'Excursion to the legendary volcanic crater Boga Lake, meet local Marma artisans, and enjoy authentic tribal bamboo chicken lunch.', 'রহস্যময় প্রাকৃতিক বগা লেক দর্শন, স্থানীয় পাহাড়ি আদিবাসীদের জীবনযাত্রা দেখা এবং বাঁশের ভেতর রান্না করা চিকেনের স্বাদ গ্রহণ।'),
    ('a5555555-5555-5555-5555-555555555555', 4, 'Golden Temple & Return Journey', 'স্বর্ণমন্দির দর্শন ও বিদায়', 'Visit Buddha Dhatu Jadi golden temple perched on the hill crest, browse tribal fabric markets, and return journey.', 'পাহাড়ের চূড়ায় অবস্থিত দৃষ্টিনন্দন স্বর্ণমন্দির দর্শন, পাহাড়ি তাঁতের চাদর কেনাকাটা এবং সমাপ্তি।'),

    -- Tanguar Haor Package
    ('a6666666-6666-6666-6666-666666666666', 1, 'Houseboat Check-in & Sunset at Tanguar Haor', 'হাউসবোটে চেক-ইন ও টাঙ্গুয়ার হাওরে সূর্যাস্ত', 'Board your private luxury wooden houseboat at Tahirpur, cruise past migratory bird sanctuaries, and witness sunset from the watchtower.', 'তাহিরপুর থেকে বিলাসবহুল এসি হাউসবোটে আরোহণ, ওয়াচ টাওয়ার পয়েন্টে বিশাল হাওরের বুকে সূর্যাস্ত দর্শন।'),
    ('a6666666-6666-6666-6666-666666666666', 2, 'Niladri Lake, Shimul Bagan & Jadukata River', 'নীলাদ্রি লেক, শিমুল বাগান ও যাদুকাটা নদী', 'Morning kayak excursion at Niladri blue lake, photography at red Shimul tree forest, swimming in crystal Jadukata waters, and departure.', 'নীলাদ্রি লেকে কায়াকিং, বসন্তের শিমুল বাগান দর্শন এবং যাদুকাটা নদীর স্বচ্ছ শীতল পানিতে সাঁতার ও বিদায়।'),

    -- Sundarbans Package
    ('a7777777-7777-7777-7777-777777777777', 1, 'Boarding Ship & Harbaria Eco Trail', 'জাহাজে যাত্রা শুরু ও হারবাড়িয়া ইকোট্যুরিজম কেন্দ্র', 'Embark on our luxury cruise ship at Mongla Port, enter Sundarbans National Park, and take wooden walkway tour through Harbaria mangrove trail.', 'মংলা বন্দর থেকে জাহাজে যাত্রা, হারবাড়িয়া ইকো-সেন্টারের কাঠের ট্রেইলে হেঁটে সুন্দরী ও গোলপাতা বন দর্শন।'),
    ('a7777777-7777-7777-7777-777777777777', 2, 'Kotka Sanctuary, Tiger Track & Jamtola Beach', 'কটকা অভয়ারণ্য, বাঘের পদচিহ্ন ও জামতলা সৈকত', 'Full day excursion at Kotka sanctuary. Spot herds of spotted deer, monitor lizards, walk along isolated Jamtola sea beach with armed forest guards.', 'সশস্ত্র বনরক্ষীর পাহারায় কটকার গভীর বনে শত শত হরিণের পাল দেখা, বাঘের পায়ের ছাপ খোঁজা এবং নির্জন জামতলা সৈকত ভ্রমণ।'),
    ('a7777777-7777-7777-7777-777777777777', 3, 'Dawn Silent Canoe Creek Safari & Return', 'ভোরবেলায় নীরব ক্যানেল ক্রুজ ও ফিরতি পথ', 'Board small engine-less wooden country boats at dawn for silent bird and wildlife watching in narrow mangrove creeks, return cruise to port.', 'ভোরবেলায় শব্দহীন কাঠের নৌকায় সরু খালে পাখির কলকাকলি ও বন্যপ্রাণী দর্শন শেষে মংলা বন্দরের উদ্দেশ্যে যাত্রা।')
ON CONFLICT (package_id, day_no) DO NOTHING;

-- 4. SEED PACKAGE ITEMS (Inclusions, Exclusions, Notes)
INSERT INTO public.package_items (package_id, type, text_en, text_bn, sort_order)
VALUES
    -- Saint Martin
    ('a4444444-4444-4444-4444-444444444444', 'included', 'Roundtrip Keari Sindbad / Bay One cruise ship tickets', 'জাহাজে আসা-যাওয়ার নিশ্চিত রাউন্ডট্রিপ টিকিট', 1),
    ('a4444444-4444-4444-4444-444444444444', 'included', '2 Nights beachfront eco-resort AC accommodation', 'সৈকত সংলগ্ন রিসোর্টে ২ রাত এসি রুম', 2),
    ('a4444444-4444-4444-4444-444444444444', 'included', 'Reserved speedboat excursion to Chera Dwip', 'ছেঁড়া দ্বীপে রিজার্ভ স্পিডবোট যাতায়াত', 3),
    ('a4444444-4444-4444-4444-444444444444', 'included', 'Special live seafood & BBQ dinner on the beach', 'সৈকতে লাইভ সামুদ্রিক মাছ ও বারবিকিউ ডিনার', 4),
    ('a4444444-4444-4444-4444-444444444444', 'excluded', 'Dhaka-Cox''s Bazar intercity transport', 'ঢাকা-কক্সবাজার যাতায়াত খরচ', 1),
    ('a4444444-4444-4444-4444-444444444444', 'excluded', 'Personal scuba diving or water sport fees', 'ব্যক্তিগত স্কুবা ডাইভিং বা ওয়াটার স্পোর্ট ফি', 2),

    -- Bandarban
    ('a5555555-5555-5555-5555-555555555555', 'included', 'Reserved 4x4 Chander Gari jeep for all 4 days with experienced hill driver', '৪ দিনের জন্য রিজার্ভ ৪x৪ চাঁদের গাড়ি ও অভিজ্ঞ পাহাড়ি চালক', 1),
    ('a5555555-5555-5555-5555-555555555555', 'included', '1 Night at Nilgiri Army Hill Resort + 2 Nights in Bandarban Town', '১ রাত নীলগিরি রিসোর্টে + ২ রাত বান্দরবান শহরের রিসোর্টে থাকা', 2),
    ('a5555555-5555-5555-5555-555555555555', 'included', 'Remakri river motorboat fare & certified tribal trekking guide', 'রেমাক্রি ইঞ্জিন নৌকার ভাড়া ও অভিজ্ঞ পাহাড়ি গাইড', 3),
    ('a5555555-5555-5555-5555-555555555555', 'included', 'All meals including famous Marma Bamboo Chicken feast', 'সকল ব্রেকফাস্ট, লাঞ্চ ও ঐতিহ্যবাহী বাঁশ মুরগির ডিনার', 4),
    ('a5555555-5555-5555-5555-555555555555', 'excluded', 'Dhaka-Bandarban interdistrict bus ticket', 'ঢাকা-বান্দরবান দূরপাল্লার বাস টিকিট', 1),

    -- Tanguar Haor
    ('a6666666-6666-6666-6666-666666666666', 'included', '2 Days exclusive cabin accommodation on luxury traditional houseboat', 'বিলাসবহুল ঐতিহ্যবাহী কাঠের হাউসবোটে ২ দিনের এসি কেবিন', 1),
    ('a6666666-6666-6666-6666-666666666666', 'included', '6 Rich meals including Haor Duck Curry & fresh Boal/Rui fish', '৬ বেলা রাজকীয় খাবার (হাওরের হাঁসের মাংস ও তাজা মাছের ভোজ)', 2),
    ('a6666666-6666-6666-6666-666666666666', 'included', 'Niladri Lake entry, bike transfer to Shimul Bagan & Jadukata', 'নীলাদ্রি লেক দর্শন, শিমুল বাগান ও যাদুকাটা নদী ভ্রমণ', 3),
    ('a6666666-6666-6666-6666-666666666666', 'included', 'Free life jackets and kayaks for swimming in Haor', 'হাওরে সাঁতারের জন্য লাইফ জ্যাকেট ও কায়াকিং সুবিধা', 4),

    -- Sundarbans
    ('a7777777-7777-7777-7777-777777777777', 'included', '3 Nights luxury tourist vessel accommodation (AC Twin Cabins)', 'বিলাসবহুল ট্যুরিস্ট জাহাজে ৩ রাত এসি কেবিনে থাকার ব্যবস্থা', 1),
    ('a7777777-7777-7777-7777-777777777777', 'included', 'Forest Department armed security guards for all jungle expeditions', 'জঙ্গলে ট্র্যাকিংয়ের জন্য বনবিভাগের সশস্ত্র গানম্যান ও নিরাপত্তা', 2),
    ('a7777777-7777-7777-7777-777777777777', 'included', 'All entrance tickets, revenue fees, and silent canal canoe trips', 'সব জাতীয় উদ্যান প্রবেশ ফি এবং সরু ক্যানেলে নৌকা ভ্রমণ', 3),
    ('a7777777-7777-7777-7777-777777777777', 'included', 'All main meals, evening snacks, and 24/7 tea/coffee aboard', 'জাহাজে প্রতিদিন ৩ বেলার সুস্বাদু বুফে খাবার ও সার্বক্ষণিক চা/কফি', 4)
ON CONFLICT DO NOTHING;

-- 5. SEED PACKAGE DEPARTURES (Realistic Upcoming Winter Dates)
INSERT INTO public.package_departures (package_id, departure_date, capacity, available_seats, status)
VALUES
    -- Saint Martin Departures
    ('a4444444-4444-4444-4444-444444444444', '2026-12-05', 16, 8, 'available'),
    ('a4444444-4444-4444-4444-444444444444', '2026-12-12', 16, 3, 'few_seats'),
    ('a4444444-4444-4444-4444-444444444444', '2026-12-19', 16, 0, 'sold_out'),
    ('a4444444-4444-4444-4444-444444444444', '2026-12-26', 16, 12, 'available'),

    -- Bandarban Departures
    ('a5555555-5555-5555-5555-555555555555', '2026-12-08', 12, 6, 'available'),
    ('a5555555-5555-5555-5555-555555555555', '2026-12-15', 12, 2, 'few_seats'),
    ('a5555555-5555-5555-5555-555555555555', '2026-12-22', 12, 0, 'sold_out'),

    -- Tanguar Haor Departures
    ('a6666666-6666-6666-6666-666666666666', '2026-12-06', 18, 10, 'available'),
    ('a6666666-6666-6666-6666-666666666666', '2026-12-13', 18, 4, 'few_seats'),
    ('a6666666-6666-6666-6666-666666666666', '2026-12-20', 18, 14, 'available'),

    -- Sundarbans Departures
    ('a7777777-7777-7777-7777-777777777777', '2026-12-10', 24, 15, 'available'),
    ('a7777777-7777-7777-7777-777777777777', '2026-12-18', 24, 3, 'few_seats'),
    ('a7777777-7777-7777-7777-777777777777', '2026-12-25', 24, 0, 'sold_out'),

    -- Kuakata Departures
    ('a8888888-8888-8888-8888-888888888888', '2026-12-07', 20, 11, 'available'),
    ('a8888888-8888-8888-8888-888888888888', '2026-12-14', 20, 5, 'few_seats')
ON CONFLICT DO NOTHING;

-- 6. SEED ADDITIONAL HIGH-RES GALLERY DISPATCHES
INSERT INTO public.gallery_images (image_url, title, location, category, badge, status, sort_order)
VALUES
    ('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop', 'Turquoise Waves of Chera Dwip', 'Saint Martin Island', 'coastal', 'Coral Expedition', 'published', 7),
    ('https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=1200&auto=format&fit=crop', 'Nilgiri Clouds Flowing through Peaks', 'Bandarban Hill Tracts', 'hills', 'High Summit', 'published', 8),
    ('https://images.unsplash.com/photo-1510414842594-a61752afb394?q=80&w=1200&auto=format&fit=crop', 'Crimson Sun Dipping into Kuakata Sea', 'Kuakata Beach', 'coastal', 'Golden Hour', 'published', 9),
    ('https://images.unsplash.com/photo-1598890777032-bde13fbe3493?q=80&w=1200&auto=format&fit=crop', 'Emerald Waters of Niladri Quarry Lake', 'Tahirpur, Sunamganj', 'riverine', 'Haor Wonder', 'published', 10),
    ('https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?q=80&w=1200&auto=format&fit=crop', 'Spotted Deer Herd at Kotka Shore', 'Sundarbans Tiger Reserve', 'forest', 'Wildlife Haven', 'published', 11)
ON CONFLICT DO NOTHING;

-- Final Grant to ensure all newly created tables and seeded rows are accessible
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;
