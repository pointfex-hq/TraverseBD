import { adminStore } from '@backend/data/admin-mock-data';
import { Package, PackageDeparture } from '@backend/types/database.types';
import { validatePackagePrice } from '@backend/services/pricing.service';
import { getAdminClient } from '@backend/database/admin';
import { createServerClient } from '@backend/database/server';

async function syncPackageToSupabase(pkg: any) {
  const supabase = getAdminClient();
  if (!supabase) return;

  try {
    let destId = pkg.destination_id;
    // Check if destId exists in Supabase
    let destFound = false;
    if (destId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destId)) {
      const { data: dRow } = await supabase.from('destinations').select('id').eq('id', destId).maybeSingle();
      if (dRow) destFound = true;
    }

    if (!destFound) {
      const destSlug = pkg.destination?.slug || 'sajek-valley';
      const destName = pkg.destination?.name_en || '';
      const { data: destRow } = await supabase
        .from('destinations')
        .select('id')
        .or(`slug.eq.${destSlug}${destName ? `,name_en.ilike.%${destName}%` : ''}`)
        .limit(1)
        .maybeSingle();

      if (destRow) {
        destId = destRow.id;
      } else {
        const { data: firstDest } = await supabase.from('destinations').select('id').limit(1).maybeSingle();
        destId = firstDest?.id || 'd1111111-1111-1111-1111-111111111111';
      }
    }

    let catId = pkg.category_id;
    let catFound = false;
    if (catId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(catId)) {
      const { data: cRow } = await supabase.from('categories').select('id').eq('id', catId).maybeSingle();
      if (cRow) catFound = true;
    }

    if (!catFound) {
      const catSlug = pkg.category?.slug || 'beach-coastal';
      const catName = pkg.category?.name_en || '';
      const { data: catRow } = await supabase
        .from('categories')
        .select('id')
        .or(`slug.eq.${catSlug}${catName ? `,name_en.ilike.%${catName}%` : ''}`)
        .limit(1)
        .maybeSingle();

      if (catRow) {
        catId = catRow.id;
      } else {
        const { data: firstCat } = await supabase.from('categories').select('id').limit(1).maybeSingle();
        catId = firstCat?.id || 'c1111111-1111-1111-1111-111111111111';
      }
    }

    const { data: upsertedPkg, error: upsertErr } = await supabase.from('packages').upsert(
      {
        slug: pkg.slug,
        destination_id: destId,
        category_id: catId,
        title_en: pkg.title_en,
        title_bn: pkg.title_bn || pkg.title_en,
        short_description_en: pkg.short_description_en || pkg.title_en,
        short_description_bn: pkg.short_description_bn || pkg.title_en,
        full_description_en: pkg.full_description_en || pkg.short_description_en || pkg.title_en,
        full_description_bn: pkg.full_description_bn || pkg.short_description_bn || pkg.title_en,
        price_mode: pkg.price_mode || 'fixed',
        price_bdt: Math.round(pkg.price_bdt),
        duration_days: pkg.duration_days || 3,
        duration_nights: pkg.duration_nights || 2,
        cover_image_url: pkg.cover_image_url,
        status: pkg.status || 'published',
        is_featured: !!pkg.is_featured,
        is_trending: !!pkg.is_trending,
      },
      { onConflict: 'slug' }
    ).select().single();

    if (upsertErr) {
      console.error('Failed to sync package to Supabase:', upsertErr);
    } else if (upsertedPkg?.id) {
      pkg.id = upsertedPkg.id;
      if (pkg.departures && pkg.departures.length > 0) {
        await supabase.from('package_departures').delete().eq('package_id', upsertedPkg.id);
        const departureRows = pkg.departures.map((d: any) => ({
          package_id: upsertedPkg.id,
          departure_date: d.departure_date || '2026-12-15',
          capacity: d.capacity || 20,
          available_seats: d.available_seats !== undefined ? d.available_seats : 5,
          status: d.available_seats === 0 ? 'sold_out' : (d.available_seats <= 4 ? 'few_seats' : 'available'),
        }));
        await supabase.from('package_departures').insert(departureRows);
      }
    }
  } catch (err) {
    console.error('Failed to sync package to Supabase exception:', err);
  }
}

async function removePackageFromSupabase(idOrSlug: string) {
  const supabase = getAdminClient();
  if (!supabase) return;
  try {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    let pkgId = isUUID ? idOrSlug : null;
    if (!pkgId) {
      const { data } = await supabase.from('packages').select('id').eq('slug', idOrSlug).maybeSingle();
      if (data?.id) pkgId = data.id;
    }
    if (pkgId) {
      await supabase.from('package_departures').delete().eq('package_id', pkgId);
      await supabase.from('package_items').delete().eq('package_id', pkgId);
      await supabase.from('packages').delete().eq('id', pkgId);
    } else {
      await supabase.from('packages').delete().eq('slug', idOrSlug);
    }
  } catch (err) {
    console.error('Failed to delete package from Supabase:', err);
  }
}

async function updatePackageStatusInSupabase(idOrSlug: string, status: string) {
  const supabase = getAdminClient();
  if (!supabase) return;
  try {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    if (isUUID) {
      await supabase.from('packages').update({ status }).eq('id', idOrSlug);
    } else {
      await supabase.from('packages').update({ status }).eq('slug', idOrSlug);
    }
  } catch (err) {
    console.error('Failed to update package status in Supabase:', err);
  }
}

export async function getAllAdminPackages(): Promise<Package[]> {
  const supabase = getAdminClient() || createServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('packages')
        .select('*, destination:destinations(*), category:categories(*), departures:package_departures(*)')
        .order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        adminStore.packages = data as Package[];
        return data as Package[];
      }
    } catch {
      // fallback
    }
  }
  return adminStore.packages;
}

export async function getAdminPackageById(id: string): Promise<Package | null> {
  const memoryPkg = adminStore.packages.find((p) => p.id === id || p.slug === id);
  if (memoryPkg) return memoryPkg;

  const supabase = getAdminClient() || createServerClient();
  if (supabase) {
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      let query = supabase.from('packages').select('*, destination:destinations(*), category:categories(*), departures:package_departures(*)');
      if (isUUID) {
        query = query.eq('id', id);
      } else {
        query = query.eq('slug', id);
      }
      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        return data as Package;
      }
    } catch {
      // fallback
    }
  }
  return null;
}

export interface CreatePackageInput {
  title_en: string;
  title_bn: string;
  slug?: string;
  destination_id: string;
  category_id: string;
  short_description_en: string;
  short_description_bn: string;
  full_description_en: string;
  full_description_bn: string;
  price_bdt: number;
  price_mode?: 'fixed' | 'starting_from';
  duration_days: number;
  duration_nights: number;
  cover_image_url: string;
  status?: 'draft' | 'published';
  is_featured?: boolean;
  is_trending?: boolean;
  rating_average?: number;
  reviews_count?: number;
  itinerary?: { id?: string; day_no: number; title_en: string; description_en: string }[];
  inclusions?: string[];
  exclusions?: string[];
  departures?: Partial<PackageDeparture>[];
}

export async function createAdminPackage(input: CreatePackageInput, adminEmail = 'admin@traversebd.com'): Promise<Package> {
  // Validate whole BDT integer invariant
  validatePackagePrice(input.price_bdt);

  const slug =
    input.slug ||
    input.title_en
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const newId = `pkg-${Date.now()}`;
  const now = new Date().toISOString();

  // Find or auto-create destination relation
  let destination = adminStore.destinations.find(
    (d) =>
      d.id === input.destination_id ||
      d.name_en.toLowerCase() === input.destination_id.toLowerCase() ||
      d.slug.toLowerCase() === input.destination_id.toLowerCase()
  );

  if (!destination && input.destination_id && input.destination_id.trim().length >= 2) {
    const destName = input.destination_id.trim();
    const destSlug =
      destName
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || `dest-${Date.now()}`;

    const newDest: any = {
      id: `dest-${Date.now()}`,
      slug: destSlug,
      name_en: destName,
      name_bn: destName,
      region: 'Bangladesh',
      short_description_en: `Scenic travel corridor across ${destName}, Bangladesh.`,
      short_description_bn: `${destName} ভ্রমণ`,
      cover_image_url:
        'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=1200&q=80',
      is_popular: true,
      created_at: now,
      updated_at: now,
    };
    adminStore.destinations.push(newDest);
    destination = newDest;
  }

  // Find or auto-create category relation
  let category = adminStore.categories.find(
    (c) =>
      c.id === input.category_id ||
      c.name_en.toLowerCase() === input.category_id.toLowerCase() ||
      c.slug.toLowerCase() === input.category_id.toLowerCase()
  );

  if (!category && input.category_id && input.category_id.trim().length >= 2) {
    const catName = input.category_id.trim();
    const catSlug =
      catName
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`;

    const newCat: any = {
      id: `cat-${Date.now()}`,
      slug: catSlug,
      name_en: catName,
      name_bn: catName,
      description_en: `${catName} expeditions and journeys across Bangladesh.`,
      description_bn: `${catName} ট্যুর`,
      icon: 'explore',
      created_at: now,
      updated_at: now,
    };
    adminStore.categories.push(newCat);
    category = newCat;
  }

  const finalDestinationId = destination ? destination.id : input.destination_id;
  const finalCategoryId = category ? category.id : input.category_id;

  const newPackage: any = {
    id: newId,
    slug,
    destination_id: finalDestinationId,
    category_id: finalCategoryId,
    title_en: input.title_en,
    title_bn: input.title_bn,
    short_description_en: input.short_description_en,
    short_description_bn: input.short_description_bn,
    full_description_en: input.full_description_en,
    full_description_bn: input.full_description_bn,
    price_bdt: Math.round(input.price_bdt),
    price_mode: input.price_mode || 'fixed',
    duration_days: input.duration_days,
    duration_nights: input.duration_nights,
    cover_image_url:
      input.cover_image_url ||
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDpUVy88M-JfS7aa1VRk5EQP84477D1d4N0yAaGUV17rNaVLqjOHDD1kPiIz-4BZBuGoLUEU2nleVT9LEyqekyrtQg3z_ZLNMH0RWGqZN8PElx2iuEG5N67z54yhKoPsI3MCic-vc430pF7LvB572knrtsX2RmgHwcTTBYjl1c1Vqvmu2WqS6q1vL7NHSjn90i7lLQzg9YSoDEpIVlGP_wOwziOJuGPSbPTPccyVIuU',
    status: input.status || 'draft',
    is_featured: !!input.is_featured,
    is_trending: !!input.is_trending,
    rating_average: input.rating_average !== undefined ? Number(input.rating_average) : 4.95,
    reviews_count: input.reviews_count !== undefined ? Number(input.reviews_count) : 120,
    created_at: now,
    updated_at: now,
    destination: destination
      ? {
          id: destination.id,
          slug: destination.slug,
          name_en: destination.name_en,
          name_bn: destination.name_bn,
          region: destination.region,
        }
      : undefined,
    category: category
      ? {
          id: category.id,
          slug: category.slug,
          name_en: category.name_en,
          name_bn: category.name_bn,
        }
      : undefined,
    itinerary: (input.itinerary || []).map((it, idx) => ({
      id: it.id || `itin-${Date.now()}-${idx}`,
      package_id: newId,
      day_no: it.day_no || idx + 1,
      title_en: it.title_en || `Day ${idx + 1}`,
      title_bn: it.title_en || `Day ${idx + 1}`,
      description_en: it.description_en || '',
      description_bn: it.description_en || '',
      created_at: now,
    })),
    items: [
      ...(input.inclusions || []).map((inc, idx) => ({
        id: `inc-${Date.now()}-${idx}`,
        package_id: newId,
        type: 'included' as const,
        text_en: inc,
        text_bn: inc,
        sort_order: idx + 1,
        created_at: now,
      })),
      ...(input.exclusions || []).map((exc, idx) => ({
        id: `exc-${Date.now()}-${idx}`,
        package_id: newId,
        type: 'excluded' as const,
        text_en: exc,
        text_bn: exc,
        sort_order: idx + 1,
        created_at: now,
      })),
    ],
    departures: (input.departures || []).map((dep, idx) => ({
      id: `dep-${Date.now()}-${idx}`,
      package_id: newId,
      departure_date: dep.departure_date || new Date().toISOString().split('T')[0],
      capacity: dep.capacity || 20,
      available_seats: dep.available_seats !== undefined ? dep.available_seats : (dep.capacity || 20),
      status: (dep.available_seats || 20) === 0 ? 'sold_out' : (dep.available_seats || 20) <= 5 ? 'few_seats' : 'available',
      created_at: now,
      updated_at: now,
    })),
  };

  await syncPackageToSupabase(newPackage);
  adminStore.packages.unshift(newPackage);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'PACKAGE_CREATED',
    slug,
    `Created package "${input.title_en}" with price ${input.price_bdt} BDT`
  );

  return newPackage;
}

export async function updateAdminPackage(
  id: string,
  updates: Partial<CreatePackageInput>,
  adminEmail = 'admin@traversebd.com'
): Promise<Package | null> {
  let existing = adminStore.packages.find((p) => p.id === id || p.slug === id);
  if (!existing) {
    existing = (await getAdminPackageById(id)) || undefined;
  }
  if (!existing) return null;
  let destination = existing.destination;
  let category = existing.category;
  let destinationId = updates.destination_id || existing.destination_id;
  let categoryId = updates.category_id || existing.category_id;

  if (updates.destination_id) {
    const foundDest = adminStore.destinations.find(
      (d) =>
        d.id === updates.destination_id ||
        d.name_en.toLowerCase() === updates.destination_id!.toLowerCase() ||
        d.slug.toLowerCase() === updates.destination_id!.toLowerCase()
    );
    if (foundDest) {
      destination = {
        id: foundDest.id,
        slug: foundDest.slug,
        name_en: foundDest.name_en,
        name_bn: foundDest.name_bn,
        region: foundDest.region,
      };
      destinationId = foundDest.id;
    } else if (updates.destination_id.trim().length >= 2) {
      const destName = updates.destination_id.trim();
      const destSlug =
        destName
          .toLowerCase()
          .replace(/[^\w\s-]/g, '')
          .replace(/[\s_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || `dest-${Date.now()}`;
      const newDest: any = {
        id: `dest-${Date.now()}`,
        slug: destSlug,
        name_en: destName,
        name_bn: destName,
        region: 'Bangladesh',
        short_description_en: `Scenic travel corridor across ${destName}, Bangladesh.`,
        short_description_bn: `${destName} ভ্রমণ`,
        cover_image_url:
          'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=1200&q=80',
        is_popular: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      adminStore.destinations.push(newDest);
      destination = {
        id: newDest.id,
        slug: newDest.slug,
        name_en: newDest.name_en,
        name_bn: newDest.name_bn,
        region: newDest.region,
      };
      destinationId = newDest.id;
    }
  }

  if (updates.category_id) {
    const foundCat = adminStore.categories.find(
      (c) =>
        c.id === updates.category_id ||
        c.name_en.toLowerCase() === updates.category_id!.toLowerCase() ||
        c.slug.toLowerCase() === updates.category_id!.toLowerCase()
    );
    if (foundCat) {
      category = {
        id: foundCat.id,
        slug: foundCat.slug,
        name_en: foundCat.name_en,
        name_bn: foundCat.name_bn,
      };
      categoryId = foundCat.id;
    } else if (updates.category_id.trim().length >= 2) {
      const catName = updates.category_id.trim();
      const catSlug =
        catName
          .toLowerCase()
          .replace(/[^\w\s-]/g, '')
          .replace(/[\s_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`;
      const newCat: any = {
        id: `cat-${Date.now()}`,
        slug: catSlug,
        name_en: catName,
        name_bn: catName,
        description_en: `${catName} expeditions and journeys across Bangladesh.`,
        description_bn: `${catName} ট্যুর`,
        icon: 'explore',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      adminStore.categories.push(newCat);
      category = {
        id: newCat.id,
        slug: newCat.slug,
        name_en: newCat.name_en,
        name_bn: newCat.name_bn,
      };
      categoryId = newCat.id;
    }
  }

  let itinerary = existing.itinerary;
  if (updates.itinerary !== undefined) {
    itinerary = (updates.itinerary || []).map((it, idx) => ({
      id: it.id || `itin-${Date.now()}-${idx}`,
      package_id: id,
      day_no: it.day_no || idx + 1,
      title_en: it.title_en || `Day ${idx + 1}`,
      title_bn: it.title_en || `Day ${idx + 1}`,
      description_en: it.description_en || '',
      description_bn: it.description_en || '',
      created_at: new Date().toISOString(),
    }));
  }

  let items = existing.items;
  if (updates.inclusions !== undefined || updates.exclusions !== undefined) {
    const existingInclusions = (existing.items || [])
      .filter((i: any) => i.type === 'included')
      .map((i: any) => i.text_en);
    const existingExclusions = (existing.items || [])
      .filter((i: any) => i.type === 'excluded')
      .map((i: any) => i.text_en);

    const finalInclusions = updates.inclusions !== undefined ? updates.inclusions : existingInclusions;
    const finalExclusions = updates.exclusions !== undefined ? updates.exclusions : existingExclusions;

    items = [
      ...finalInclusions.map((inc, idx) => ({
        id: `inc-${Date.now()}-${idx}`,
        package_id: id,
        type: 'included' as const,
        text_en: inc,
        text_bn: inc,
        sort_order: idx + 1,
        created_at: new Date().toISOString(),
      })),
      ...finalExclusions.map((exc, idx) => ({
        id: `exc-${Date.now()}-${idx}`,
        package_id: id,
        type: 'excluded' as const,
        text_en: exc,
        text_bn: exc,
        sort_order: idx + 1,
        created_at: new Date().toISOString(),
      })),
    ];
  }

  let departures = existing.departures;
  if (updates.departures !== undefined) {
    departures = (updates.departures || []).map((dep: any, idx: number) => {
      const cap = Number(dep.capacity) || 20;
      const avail = dep.available_seats !== undefined ? Number(dep.available_seats) : cap;
      const status = avail === 0 ? 'sold_out' : avail <= 5 ? 'few_seats' : 'available';
      return {
        id: dep.id || `dep-${Date.now()}-${idx}`,
        package_id: id,
        departure_date: dep.departure_date || new Date().toISOString().split('T')[0],
        capacity: cap,
        available_seats: avail,
        status,
        created_at: dep.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    });
  }

  const updatedPackage: any = {
    ...existing,
    ...updates,
    destination_id: destinationId,
    category_id: categoryId,
    destination,
    category,
    itinerary,
    items,
    departures,
    rating_average:
      updates.rating_average !== undefined
        ? Number(updates.rating_average)
        : existing.rating_average || 4.95,
    reviews_count:
      updates.reviews_count !== undefined
        ? Number(updates.reviews_count)
        : existing.reviews_count || 120,
    is_featured: updates.is_featured !== undefined ? !!updates.is_featured : existing.is_featured,
    updated_at: new Date().toISOString(),
  };

  await syncPackageToSupabase(updatedPackage);
  const idx = adminStore.packages.findIndex((p) => p.id === id || p.slug === id);
  if (idx !== -1) {
    adminStore.packages[idx] = updatedPackage;
  } else {
    adminStore.packages.unshift(updatedPackage);
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'PACKAGE_UPDATED',
    existing.slug,
    `Updated package details for "${updatedPackage.title_en}"`
  );

  return updatedPackage;
}

export async function togglePackageStatus(id: string, adminEmail = 'admin@traversebd.com'): Promise<Package | null> {
  let pkg = adminStore.packages.find((p) => p.id === id || p.slug === id);
  if (!pkg) {
    pkg = (await getAdminPackageById(id)) || undefined;
  }
  if (!pkg) return null;

  const oldStatus = pkg.status;
  pkg.status = pkg.status === 'published' ? 'draft' : 'published';
  pkg.updated_at = new Date().toISOString();
  await updatePackageStatusInSupabase(id, pkg.status);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'PACKAGE_STATUS_TOGGLED',
    pkg.slug,
    `Status changed from ${oldStatus.toUpperCase()} to ${pkg.status.toUpperCase()}`
  );

  return pkg;
}

export async function deleteAdminPackage(id: string, adminEmail = 'admin@traversebd.com'): Promise<boolean> {
  const index = adminStore.packages.findIndex((p) => p.id === id || p.slug === id);
  const deleted = index !== -1 ? adminStore.packages.splice(index, 1)[0] : null;

  await removePackageFromSupabase(deleted?.slug || id);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'PACKAGE_DELETED',
    deleted?.slug || id,
    `Permanently deleted package "${deleted?.title_en || id}"`
  );

  return true;
}
