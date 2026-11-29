import { adminStore } from '@backend/data/admin-mock-data';
import { Destination } from '@backend/types/database.types';
import { getAdminClient } from '@backend/database/admin';
import { createServerClient } from '@backend/database/server';

export async function getAllAdminDestinations(): Promise<Destination[]> {
  const supabase = getAdminClient() || createServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('destinations')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        adminStore.destinations = data as Destination[];
        return data as Destination[];
      }
    } catch {
      // fallback
    }
  }
  return adminStore.destinations;
}

export async function createAdminDestination(
  input: {
    name_en: string;
    name_bn: string;
    region: string;
    short_description_en: string;
    short_description_bn: string;
    full_description_en?: string;
    full_description_bn?: string;
    cover_image_url?: string;
    is_featured?: boolean;
    status?: 'draft' | 'published';
  },
  adminEmail = 'admin@traversebd.com'
): Promise<Destination> {
  const slug = input.name_en
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const newDest: Destination = {
    id: `dest-${Date.now()}`,
    slug,
    name_en: input.name_en,
    name_bn: input.name_bn,
    region: input.region,
    short_description_en: input.short_description_en,
    short_description_bn: input.short_description_bn,
    full_description_en: input.full_description_en || input.short_description_en,
    full_description_bn: input.full_description_bn || input.short_description_bn,
    cover_image_url:
      input.cover_image_url ||
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAtPHh2iaz5X9KmvXNLkCUmO933HB1CY580l3wazkJoj3Gvec3OBvEjYhkOJ0q5-vjrguFJSP7vaJacV8a_c4uLCvm4np0xphq7ZA9fPh-OSj2YBTU_DKGEQw_4uCjRAJS8CNiaoGSz8SD0Y5scBH0iZNL6UqtOXHRLXvgFPvMe4J6lymyO3cksqPznEb0oAjYZqKBvU-5_EDkHCJkYSTmuBHPp--4WEkJJSHlevDB2',
    highlights: ['Scenic Views', 'Local Culture', 'Eco Trekking'],
    travel_tips: ['Best visited between Oct and Mar', 'Hire certified local guides'],
    status: input.status || 'published',
    is_featured: !!input.is_featured,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // Sync to Supabase
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('destinations')
        .upsert(
          {
            slug: newDest.slug,
            name_en: newDest.name_en,
            name_bn: newDest.name_bn,
            region: newDest.region,
            short_description_en: newDest.short_description_en,
            short_description_bn: newDest.short_description_bn,
            full_description_en: newDest.full_description_en,
            full_description_bn: newDest.full_description_bn,
            cover_image_url: newDest.cover_image_url,
            highlights: newDest.highlights,
            travel_tips: newDest.travel_tips,
            status: newDest.status,
            is_featured: newDest.is_featured,
          },
          { onConflict: 'slug' }
        )
        .select()
        .single();
      if (data?.id) {
        newDest.id = data.id;
      }
    } catch (e) {
      console.error('Failed to sync destination to Supabase:', e);
    }
  }

  adminStore.destinations.push(newDest);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'DESTINATION_CREATED',
    slug,
    `Added destination "${input.name_en}" (${input.region})`
  );

  return newDest;
}

export async function updateAdminDestination(
  id: string,
  updates: Partial<Destination>,
  adminEmail = 'admin@traversebd.com'
): Promise<Destination | null> {
  const index = adminStore.destinations.findIndex((d) => d.id === id || d.slug === id);
  const existing = index !== -1 ? adminStore.destinations[index] : null;

  const updated: Destination = {
    ...(existing || {
      id,
      slug: id,
      name_en: updates.name_en || '',
      name_bn: updates.name_bn || '',
      region: updates.region || 'Bangladesh',
      short_description_en: updates.short_description_en || '',
      short_description_bn: updates.short_description_bn || '',
      full_description_en: updates.full_description_en || '',
      full_description_bn: updates.full_description_bn || '',
      cover_image_url: updates.cover_image_url || '',
      highlights: [],
      travel_tips: [],
      status: 'published',
      is_featured: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }),
    ...updates,
    updated_at: new Date().toISOString(),
  };

  if (index !== -1) {
    adminStore.destinations[index] = updated;
  } else {
    adminStore.destinations.push(updated);
  }

  // Sync to Supabase
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUUID) {
        await supabase
          .from('destinations')
          .update({
            name_en: updated.name_en,
            name_bn: updated.name_bn,
            region: updated.region,
            short_description_en: updated.short_description_en,
            short_description_bn: updated.short_description_bn,
            full_description_en: updated.full_description_en,
            full_description_bn: updated.full_description_bn,
            cover_image_url: updated.cover_image_url,
            is_featured: updated.is_featured,
            status: updated.status,
            updated_at: updated.updated_at,
          })
          .eq('id', id);
      } else {
        await supabase
          .from('destinations')
          .update({
            name_en: updated.name_en,
            name_bn: updated.name_bn,
            region: updated.region,
            short_description_en: updated.short_description_en,
            short_description_bn: updated.short_description_bn,
            full_description_en: updated.full_description_en,
            full_description_bn: updated.full_description_bn,
            cover_image_url: updated.cover_image_url,
            is_featured: updated.is_featured,
            status: updated.status,
            updated_at: updated.updated_at,
          })
          .or(`id.eq.${id},slug.eq.${id}`);
      }
    } catch (e) {
      console.error('Failed to update destination in Supabase:', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'DESTINATION_UPDATED',
    updated.slug,
    `Updated destination "${updated.name_en}"`
  );

  return updated;
}

export async function deleteAdminDestination(id: string, adminEmail = 'admin@traversebd.com'): Promise<boolean> {
  const index = adminStore.destinations.findIndex((d) => d.id === id || d.slug === id);
  const deleted = index !== -1 ? adminStore.destinations.splice(index, 1)[0] : null;

  // Sync to Supabase
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUUID) {
        await supabase.from('destinations').delete().eq('id', id);
      } else {
        await supabase.from('destinations').delete().or(`id.eq.${id},slug.eq.${id}`);
      }
    } catch (e) {
      console.error('Failed to delete destination from Supabase:', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'DESTINATION_DELETED',
    deleted?.slug || id,
    `Deleted destination "${deleted?.name_en || id}"`
  );

  return true;
}
