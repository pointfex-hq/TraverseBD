import { adminStore, GalleryItem } from '@backend/data/admin-mock-data';
import { getAdminClient } from '@backend/database/admin';

export interface CreateGalleryInput {
  title: string;
  location: string;
  author?: string;
  gear?: string;
  category: 'coastal' | 'hills' | 'forests' | 'riverine' | 'cultural';
  desc?: string;
  alt?: string;
  imageUrl: string;
  aspect?: string;
  badge?: string;
  sort_order?: number;
  status?: 'published' | 'draft';
}

export async function getAllAdminGallery(): Promise<GalleryItem[]> {
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('gallery_images')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const mapped = data.map((d: any) => ({
          id: d.id,
          title: d.caption_en || d.title || 'Visual Dispatch',
          location: d.location || 'Bangladesh',
          author: d.author || 'Traverse BD Guild',
          gear: d.gear || 'Professional Optics',
          category: d.category || 'hills',
          desc: d.description || d.desc || 'High resolution documentation captured on expedition with Traverse BD field experts.',
          alt: d.alt || d.caption_en || 'Traverse BD Expedition Photo',
          imageUrl: d.image_url,
          aspect: d.aspect || 'aspect-[4/5]',
          badge: d.badge || 'Expedition Archive',
          sort_order: d.sort_order || 1,
          status: d.status || 'published',
          created_at: d.created_at,
        }));
        adminStore.gallery = mapped as GalleryItem[];
        return mapped as GalleryItem[];
      }
    } catch {
      // fallback
    }
  }
  return adminStore.gallery;
}

export function getAdminGalleryById(id: string): GalleryItem | null {
  return adminStore.gallery.find((g) => g.id === id) || null;
}

export async function createAdminGalleryItem(
  input: CreateGalleryInput,
  adminEmail = 'admin@traversebd.com'
): Promise<GalleryItem> {
  if (!input.title || !input.imageUrl || !input.location) {
    throw new Error('Title, Image URL, and Location are required.');
  }

  const categoryLabels: Record<string, string> = {
    coastal: 'Coastal & Marine',
    hills: 'Hill Tracts & Clouds',
    forests: 'Forests & Wildlife',
    riverine: 'Riverine & Haors',
    cultural: 'Cultural & Heritage',
  };

  const newItem: GalleryItem = {
    id: `gal-${Date.now()}`,
    title: input.title.trim(),
    location: input.location.trim(),
    author: input.author?.trim() || 'Traverse BD Guild',
    gear: input.gear?.trim() || 'Professional Optics',
    category: input.category || 'hills',
    desc: input.desc?.trim() || 'Curated high-resolution dispatch from Traverse BD expeditions.',
    alt: input.alt?.trim() || input.title.trim(),
    imageUrl: input.imageUrl.trim(),
    aspect: input.aspect || 'aspect-[4/5]',
    badge: input.badge?.trim() || categoryLabels[input.category] || 'Curated Archive',
    sort_order: input.sort_order || adminStore.gallery.length + 1,
    status: input.status || 'published',
    created_at: new Date().toISOString(),
  };

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const payload: any = {
        image_url: newItem.imageUrl,
        caption_en: newItem.title,
        location: newItem.location,
        category: newItem.category,
        badge: newItem.badge,
        status: newItem.status,
        sort_order: newItem.sort_order,
      };
      const { data, error } = await supabase.from('gallery_images').insert(payload).select().single();
      if (!error && data?.id) {
        newItem.id = data.id;
      }
    } catch (e) {
      console.error('Failed to sync gallery item to Supabase', e);
    }
  }

  adminStore.gallery.unshift(newItem);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'GALLERY_IMAGE_ADDED',
    newItem.id,
    `Added new gallery image "${newItem.title}" (${newItem.category})`
  );

  return newItem;
}

export async function updateAdminGalleryItem(
  id: string,
  updates: Partial<CreateGalleryInput>,
  adminEmail = 'admin@traversebd.com'
): Promise<GalleryItem | null> {
  const index = adminStore.gallery.findIndex((g) => g.id === id);
  const existing = index !== -1 ? adminStore.gallery[index] : null;

  const updatedItem: GalleryItem = {
    ...(existing || {
      id,
      title: updates.title || '',
      location: updates.location || '',
      author: updates.author || 'Traverse BD Guild',
      gear: updates.gear || 'Professional Optics',
      category: updates.category || 'hills',
      desc: updates.desc || '',
      alt: updates.alt || '',
      imageUrl: updates.imageUrl || '',
      aspect: updates.aspect || 'aspect-[4/5]',
      badge: updates.badge || 'Curated Archive',
      sort_order: updates.sort_order || 1,
      status: updates.status || 'published',
      created_at: new Date().toISOString(),
    }),
    ...updates,
  };

  if (index !== -1) {
    adminStore.gallery[index] = updatedItem;
  } else {
    adminStore.gallery.push(updatedItem);
  }

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const updatePayload: any = {};
      if (updates.imageUrl) updatePayload.image_url = updates.imageUrl;
      if (updates.title) updatePayload.caption_en = updates.title;
      if (updates.location) updatePayload.location = updates.location;
      if (updates.category) updatePayload.category = updates.category;
      if (updates.badge) updatePayload.badge = updates.badge;
      if (updates.status) updatePayload.status = updates.status;
      if (updates.sort_order !== undefined) updatePayload.sort_order = updates.sort_order;

      await supabase.from('gallery_images').update(updatePayload).eq('id', id);
    } catch (e) {
      console.error('Failed to update gallery item in Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'GALLERY_IMAGE_UPDATED',
    id,
    `Updated gallery photo details for "${updatedItem.title}"`
  );

  return updatedItem;
}

export async function deleteAdminGalleryItem(
  id: string,
  adminEmail = 'admin@traversebd.com'
): Promise<boolean> {
  const index = adminStore.gallery.findIndex((g) => g.id === id);
  const deleted = index !== -1 ? adminStore.gallery.splice(index, 1)[0] : null;

  const supabase = getAdminClient();
  if (supabase) {
    try {
      await supabase.from('gallery_images').delete().eq('id', id);
    } catch (e) {
      console.error('Failed to delete gallery item from Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'GALLERY_IMAGE_DELETED',
    id,
    `Deleted gallery photo "${deleted?.title || id}"`
  );

  return true;
}

export async function toggleGalleryStatus(
  id: string,
  adminEmail = 'admin@traversebd.com'
): Promise<GalleryItem | null> {
  const item = adminStore.gallery.find((g) => g.id === id);
  const newStatus = (item?.status || 'published') === 'draft' ? 'published' : 'draft';

  if (item) {
    item.status = newStatus;
  }

  const supabase = getAdminClient();
  if (supabase) {
    try {
      await supabase.from('gallery_images').update({ status: newStatus }).eq('id', id);
    } catch (e) {
      console.error('Failed to toggle gallery status in Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'GALLERY_STATUS_TOGGLED',
    id,
    `Toggled gallery photo "${item?.title || id}" status to ${newStatus}`
  );

  return item || null;
}
