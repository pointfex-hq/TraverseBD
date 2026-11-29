import { adminStore, Testimonial, INITIAL_TESTIMONIALS } from '@backend/data/admin-mock-data';
import { createServerClient } from '@backend/database/server';
import { getAdminClient } from '@backend/database/admin';

export type { Testimonial };
export const MOCK_TESTIMONIALS: Testimonial[] = INITIAL_TESTIMONIALS;

function getStoreTestimonials(): Testimonial[] {
  if (!adminStore.testimonials || !Array.isArray(adminStore.testimonials)) {
    adminStore.testimonials = JSON.parse(JSON.stringify(INITIAL_TESTIMONIALS));
  }
  return adminStore.testimonials;
}

export async function getPublishedTestimonials(packageSlug?: string) {
  const supabase = createServerClient() || getAdminClient();
  if (supabase) {
    try {
      let query = supabase
        .from('testimonials')
        .select('*')
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        const mapped = data.map((d: any) => ({
          id: d.id,
          name: d.name,
          role: d.role || 'Verified Explorer',
          location: d.location || 'Dhaka, Bangladesh',
          avatarUrl: d.avatar_url || 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=250&auto=format&fit=crop',
          quote: d.quote_en || d.quote || '',
          rating: d.rating || 5,
          package_title: d.package_title || 'Signature Expedition',
          package_slug: d.package_slug || 'sajek-valley-cloud-kingdom',
          date: d.date || 'Recent Journey',
          verified: d.verified !== false,
          status: d.status || 'published',
        }));
        let list = mapped as Testimonial[];
        if (packageSlug) {
          list = list.filter((t) => t.package_slug === packageSlug);
        }
        return { data: list, error: null };
      }
    } catch {
      // fallback
    }
  }

  const storeList = getStoreTestimonials();
  let list = storeList.filter((t) => t.status === 'published');
  if (packageSlug) {
    list = list.filter((t) => t.package_slug === packageSlug);
  }
  return { data: list, error: null };
}

export async function getAllAdminTestimonials(): Promise<Testimonial[]> {
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('testimonials')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const mapped = data.map((d: any) => ({
          id: d.id,
          name: d.name,
          role: d.role || 'Verified Explorer',
          location: d.location || 'Dhaka, Bangladesh',
          avatarUrl: d.avatar_url || 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=250&auto=format&fit=crop',
          quote: d.quote_en || d.quote || '',
          rating: d.rating || 5,
          package_title: d.package_title || 'Signature Expedition',
          package_slug: d.package_slug || 'sajek-valley-cloud-kingdom',
          date: d.date || 'Recent Journey',
          verified: d.verified !== false,
          status: d.status || 'published',
        }));
        adminStore.testimonials = mapped as Testimonial[];
        return mapped as Testimonial[];
      }
    } catch {
      // fallback
    }
  }
  return getStoreTestimonials();
}

export async function createAdminTestimonial(
  input: Omit<Testimonial, 'id'>,
  adminEmail = 'admin@traversebd.com'
): Promise<Testimonial> {
  const list = getStoreTestimonials();
  const newId = `t-${Date.now()}`;
  const testimonial: Testimonial = {
    ...input,
    id: newId,
    rating: Number(input.rating) || 5,
    verified: input.verified !== undefined ? Boolean(input.verified) : true,
    status: input.status || 'published',
  };

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const payload: any = {
        name: testimonial.name,
        quote_en: testimonial.quote,
        quote_bn: testimonial.quote,
        rating: testimonial.rating,
        status: testimonial.status,
      };
      const { data, error } = await supabase.from('testimonials').insert(payload).select().single();
      if (!error && data?.id) {
        testimonial.id = data.id;
      }
    } catch (e) {
      console.error('Failed to sync testimonial to Supabase', e);
    }
  }

  list.unshift(testimonial);
  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'TESTIMONIAL_CREATED',
    'testimonials',
    `Added new review from ${testimonial.name} (${testimonial.location})`
  );

  return testimonial;
}

export async function updateAdminTestimonial(
  id: string,
  updates: Partial<Testimonial>,
  adminEmail = 'admin@traversebd.com'
): Promise<Testimonial | null> {
  const list = getStoreTestimonials();
  const index = list.findIndex((t) => t.id === id);
  const existing = index !== -1 ? list[index] : null;

  const updated: Testimonial = {
    ...(existing || {
      id,
      name: updates.name || '',
      location: updates.location || '',
      avatarUrl: updates.avatarUrl || '',
      quote: updates.quote || '',
      package_title: updates.package_title || '',
      package_slug: updates.package_slug || '',
      date: updates.date || '',
      verified: true,
      status: 'published',
      rating: 5,
    }),
    ...updates,
    id,
    rating: updates.rating !== undefined ? Number(updates.rating) : (existing?.rating || 5),
  };

  if (index !== -1) {
    list[index] = updated;
  } else {
    list.unshift(updated);
  }

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const updatePayload: any = {};
      if (updates.name) updatePayload.name = updates.name;
      if (updates.quote) {
        updatePayload.quote_en = updates.quote;
        updatePayload.quote_bn = updates.quote;
      }
      if (updates.rating !== undefined) updatePayload.rating = Number(updates.rating);
      if (updates.status) updatePayload.status = updates.status;

      await supabase.from('testimonials').update(updatePayload).eq('id', id);
    } catch (e) {
      console.error('Failed to update testimonial in Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'TESTIMONIAL_UPDATED',
    'testimonials',
    `Updated review for ${updated.name}`
  );

  return updated;
}

export async function deleteAdminTestimonial(
  id: string,
  adminEmail = 'admin@traversebd.com'
): Promise<boolean> {
  const list = getStoreTestimonials();
  const existing = list.find((t) => t.id === id);

  adminStore.testimonials = list.filter((t) => t.id !== id);

  const supabase = getAdminClient();
  if (supabase) {
    try {
      await supabase.from('testimonials').delete().eq('id', id);
    } catch (e) {
      console.error('Failed to delete testimonial from Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'TESTIMONIAL_DELETED',
    'testimonials',
    `Deleted review from ${existing?.name || id}`
  );

  return true;
}
