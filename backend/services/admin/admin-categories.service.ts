import { adminStore } from '@backend/data/admin-mock-data';
import { Category } from '@backend/types/database.types';
import { getAdminClient } from '@backend/database/admin';
import { createServerClient } from '@backend/database/server';

export async function getAllAdminCategories(): Promise<Category[]> {
  const supabase = getAdminClient() || createServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && data && data.length > 0) {
        adminStore.categories = data as Category[];
        return data as Category[];
      }
    } catch {
      // fallback
    }
  }
  return adminStore.categories;
}

export async function createAdminCategory(
  input: {
    name_en: string;
    name_bn: string;
    description_en?: string;
    description_bn?: string;
    sort_order?: number;
    status?: 'draft' | 'published';
  },
  adminEmail = 'admin@traversebd.com'
): Promise<Category> {
  const slug = input.name_en
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const newCat: Category = {
    id: `cat-${Date.now()}`,
    slug,
    name_en: input.name_en,
    name_bn: input.name_bn,
    description_en: input.description_en || null,
    description_bn: input.description_bn || null,
    sort_order: input.sort_order || adminStore.categories.length + 1,
    status: input.status || 'published',
    created_at: new Date().toISOString(),
  };

  // Sync to Supabase
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('categories')
        .upsert(
          {
            slug: newCat.slug,
            name_en: newCat.name_en,
            name_bn: newCat.name_bn,
            description_en: newCat.description_en,
            description_bn: newCat.description_bn,
            sort_order: newCat.sort_order,
            status: newCat.status,
          },
          { onConflict: 'slug' }
        )
        .select()
        .single();
      if (data?.id) {
        newCat.id = data.id;
      }
    } catch (e) {
      console.error('Failed to sync category to Supabase:', e);
    }
  }

  adminStore.categories.push(newCat);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'CATEGORY_CREATED',
    slug,
    `Added category "${input.name_en}"`
  );

  return newCat;
}

export async function updateAdminCategory(
  id: string,
  updates: Partial<Category>,
  adminEmail = 'admin@traversebd.com'
): Promise<Category | null> {
  const index = adminStore.categories.findIndex((c) => c.id === id || c.slug === id);
  const existing = index !== -1 ? adminStore.categories[index] : null;

  const updated: Category = {
    id: existing?.id || id,
    slug: updates.slug || existing?.slug || id,
    name_en: updates.name_en || existing?.name_en || '',
    name_bn: updates.name_bn || existing?.name_bn || '',
    description_en: updates.description_en !== undefined ? updates.description_en : (existing?.description_en ?? null),
    description_bn: updates.description_bn !== undefined ? updates.description_bn : (existing?.description_bn ?? null),
    sort_order: updates.sort_order !== undefined ? updates.sort_order : (existing?.sort_order || 1),
    status: updates.status || existing?.status || 'published',
    created_at: existing?.created_at || new Date().toISOString(),
  };

  if (index !== -1) {
    adminStore.categories[index] = updated;
  } else {
    adminStore.categories.push(updated);
  }

  // Sync to Supabase
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUUID) {
        await supabase
          .from('categories')
          .update({
            name_en: updated.name_en,
            name_bn: updated.name_bn,
            description_en: updated.description_en,
            description_bn: updated.description_bn,
            sort_order: updated.sort_order,
            status: updated.status,
          })
          .eq('id', id);
      } else {
        await supabase
          .from('categories')
          .update({
            name_en: updated.name_en,
            name_bn: updated.name_bn,
            description_en: updated.description_en,
            description_bn: updated.description_bn,
            sort_order: updated.sort_order,
            status: updated.status,
          })
          .or(`id.eq.${id},slug.eq.${id}`);
      }
    } catch (e) {
      console.error('Failed to update category in Supabase:', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'CATEGORY_UPDATED',
    updated.slug,
    `Updated category "${updated.name_en}"`
  );

  return updated;
}

export async function deleteAdminCategory(id: string, adminEmail = 'admin@traversebd.com'): Promise<boolean> {
  const index = adminStore.categories.findIndex((c) => c.id === id || c.slug === id);
  const deleted = index !== -1 ? adminStore.categories.splice(index, 1)[0] : null;

  // Sync to Supabase
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUUID) {
        await supabase.from('categories').delete().eq('id', id);
      } else {
        await supabase.from('categories').delete().or(`id.eq.${id},slug.eq.${id}`);
      }
    } catch (e) {
      console.error('Failed to delete category from Supabase:', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'CATEGORY_DELETED',
    deleted?.slug || id,
    `Deleted category "${deleted?.name_en || id}"`
  );

  return true;
}
