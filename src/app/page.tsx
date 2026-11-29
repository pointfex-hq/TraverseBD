import React from 'react';
import HomeView from '@frontend/views/HomeView';
import { getPublishedPackages } from '@backend/services/packages.service';
import { getPublishedCategories } from '@backend/services/categories.service';
import { getPublishedTestimonials } from '@backend/services/testimonials.service';
import { getSiteSettings } from '@backend/services/settings.service';
import { adminStore } from '@backend/data/admin-mock-data';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function HomePage() {
  const [packagesRes, categoriesRes, testimonialsRes, settingsRes] = await Promise.all([
    getPublishedPackages({ limit: 12, featuredOnly: false }),
    getPublishedCategories(),
    getPublishedTestimonials(),
    getSiteSettings(),
  ]);
  const packages = packagesRes.data || [];
  const categories = categoriesRes.data || [];
  const testimonials = testimonialsRes.data || [];
  const siteSettings = (settingsRes?.data as any) || adminStore.siteSettings;

  return (
    <HomeView
      packages={packages}
      categories={categories}
      testimonials={testimonials}
      siteSettings={siteSettings}
    />
  );
}
