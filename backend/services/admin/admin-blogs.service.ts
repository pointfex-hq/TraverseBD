import { adminStore, BlogItem } from '@backend/data/admin-mock-data';
import { getAdminClient } from '@backend/database/admin';

export interface CreateBlogInput {
  title_en: string;
  slug?: string;
  excerpt_en: string;
  content_en: string;
  cover_image_url: string;
  destination_slug?: string;
  read_time?: string;
  status?: 'published' | 'draft';
  is_featured?: boolean;
  gallery_images?: string[];
}

function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function getAllAdminBlogs(): Promise<BlogItem[]> {
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .select('*, destinations(slug)')
        .order('published_at', { ascending: false });

      if (!error && data) {
        const mapped = data.map((d: any) => ({
          id: d.id,
          slug: d.slug,
          title_en: d.title_en,
          title_bn: d.title_bn || d.title_en,
          excerpt_en: d.excerpt_en,
          excerpt_bn: d.excerpt_bn || d.excerpt_en,
          content_en: d.content_en,
          content_bn: d.content_bn || d.content_en,
          cover_image_url: d.cover_image_url,
          destination_slug: d.destinations?.slug || undefined,
          read_time: '5 min read',
          status: d.status || 'published',
          published_at: d.published_at || d.created_at,
          is_featured: false,
        }));
        adminStore.blogs = mapped as BlogItem[];
        return mapped as BlogItem[];
      }
    } catch (e) {
      console.error('Failed to fetch blogs from Supabase', e);
    }
  }
  return adminStore.blogs;
}

export async function getAdminBlogById(id: string): Promise<BlogItem | null> {
  const local = adminStore.blogs.find((b) => b.id === id || b.slug === id);
  if (local) return local;

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      let query = supabase.from('blog_posts').select('*, destinations(slug)');
      if (isUuid) {
        query = query.eq('id', id);
      } else {
        query = query.or(`slug.eq.${id},id.eq.${id}`);
      }

      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        return {
          id: data.id,
          slug: data.slug,
          title_en: data.title_en,
          title_bn: data.title_bn || data.title_en,
          excerpt_en: data.excerpt_en,
          excerpt_bn: data.excerpt_bn || data.excerpt_en,
          content_en: data.content_en,
          content_bn: data.content_bn || data.content_en,
          cover_image_url: data.cover_image_url,
          destination_slug: data.destinations?.slug || undefined,
          read_time: '5 min read',
          status: data.status || 'published',
          published_at: data.published_at || data.created_at,
          is_featured: false,
        } as BlogItem;
      }
    } catch {
      // fallback
    }
  }

  return null;
}

export async function createAdminBlog(
  input: CreateBlogInput,
  adminEmail = 'admin@traversebd.com'
): Promise<BlogItem> {
  if (!input.title_en || !input.excerpt_en || !input.content_en) {
    throw new Error('Title, summary excerpt, and blog content are required.');
  }

  const slug = input.slug?.trim() ? generateSlug(input.slug) : generateSlug(input.title_en);

  // Check unique slug
  if (adminStore.blogs.some((b) => b.slug === slug)) {
    throw new Error(`A blog post with slug "${slug}" already exists.`);
  }

  if (input.is_featured) {
    adminStore.blogs.forEach((b) => {
      b.is_featured = false;
    });
  }

  const newBlog: BlogItem = {
    id: `blog-${Date.now()}`,
    slug,
    title_en: input.title_en.trim(),
    title_bn: input.title_en.trim(),
    excerpt_en: input.excerpt_en.trim(),
    excerpt_bn: input.excerpt_en.trim(),
    content_en: input.content_en.trim(),
    content_bn: input.content_en.trim(),
    cover_image_url:
      input.cover_image_url?.trim() ||
      'https://images.unsplash.com/photo-1596895111956-bf1cf0599ce5?q=80&w=1200&auto=format&fit=crop',
    destination_slug: input.destination_slug?.trim() || undefined,
    read_time: input.read_time?.trim() || '5 min read',
    status: input.status || 'published',
    published_at: new Date().toISOString(),
    is_featured: !!input.is_featured,
    gallery_images: Array.isArray(input.gallery_images)
      ? input.gallery_images.filter((img) => img && img.trim().length > 0).slice(0, 5)
      : [],
  };

  const supabase = getAdminClient();
  if (supabase) {
    try {
      let destinationId: string | null = null;
      if (newBlog.destination_slug) {
        const { data: dData } = await supabase
          .from('destinations')
          .select('id')
          .eq('slug', newBlog.destination_slug)
          .maybeSingle();
        if (dData?.id) destinationId = dData.id;
      }

      // ONLY include columns that exist in public.blog_posts table schema
      const payload: any = {
        slug: newBlog.slug,
        title_en: newBlog.title_en,
        title_bn: newBlog.title_bn,
        excerpt_en: newBlog.excerpt_en,
        excerpt_bn: newBlog.excerpt_bn,
        content_en: newBlog.content_en,
        content_bn: newBlog.content_bn,
        cover_image_url: newBlog.cover_image_url,
        destination_id: destinationId,
        status: newBlog.status,
        published_at: newBlog.published_at,
      };
      const { data, error } = await supabase.from('blog_posts').insert(payload).select().single();
      if (!error && data?.id) {
        newBlog.id = data.id;
      } else if (error) {
        console.error('Failed to sync blog to Supabase:', error);
      }
    } catch (e) {
      console.error('Failed to sync blog to Supabase', e);
    }
  }

  adminStore.blogs.unshift(newBlog);

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'BLOG_CREATED',
    newBlog.id,
    `Created blog post "${newBlog.title_en}" (${newBlog.status})`
  );

  return newBlog;
}

export async function updateAdminBlog(
  id: string,
  updates: Partial<CreateBlogInput>,
  adminEmail = 'admin@traversebd.com'
): Promise<BlogItem | null> {
  const index = adminStore.blogs.findIndex((b) => b.id === id || b.slug === id);
  const existing = index !== -1 ? adminStore.blogs[index] : null;

  let slug = existing ? existing.slug : id;
  if (updates.slug && updates.slug !== slug) {
    const formattedSlug = generateSlug(updates.slug);
    if (adminStore.blogs.some((b) => b.id !== id && b.slug !== id && b.slug === formattedSlug)) {
      throw new Error(`A blog post with slug "${formattedSlug}" already exists.`);
    }
    slug = formattedSlug;
  }

  if (updates.is_featured) {
    adminStore.blogs.forEach((b) => {
      if (b.id !== id && b.slug !== id) b.is_featured = false;
    });
  }

  const updated: BlogItem = {
    ...(existing || {
      id,
      slug,
      title_en: updates.title_en || '',
      excerpt_en: updates.excerpt_en || '',
      content_en: updates.content_en || '',
      cover_image_url: updates.cover_image_url || '',
      status: updates.status || 'published',
      published_at: new Date().toISOString(),
      is_featured: false,
    }),
    ...updates,
    slug,
    is_featured: updates.is_featured !== undefined ? !!updates.is_featured : (existing?.is_featured || false),
    gallery_images: Array.isArray(updates.gallery_images)
      ? updates.gallery_images.filter((img) => img && img.trim().length > 0).slice(0, 5)
      : existing?.gallery_images || [],
  };

  if (index !== -1) {
    adminStore.blogs[index] = updated;
  } else {
    adminStore.blogs.push(updated);
  }

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const updatePayload: any = {
        updated_at: new Date().toISOString(),
      };
      if (updates.title_en) {
        updatePayload.title_en = updates.title_en.trim();
        updatePayload.title_bn = updates.title_en.trim();
      }
      if (updates.slug) updatePayload.slug = slug;
      if (updates.excerpt_en) {
        updatePayload.excerpt_en = updates.excerpt_en.trim();
        updatePayload.excerpt_bn = updates.excerpt_en.trim();
      }
      if (updates.content_en) {
        updatePayload.content_en = updates.content_en.trim();
        updatePayload.content_bn = updates.content_en.trim();
      }
      if (updates.cover_image_url) updatePayload.cover_image_url = updates.cover_image_url.trim();
      if (updates.status) updatePayload.status = updates.status;

      if (updates.destination_slug !== undefined) {
        if (updates.destination_slug) {
          const { data: dData } = await supabase
            .from('destinations')
            .select('id')
            .eq('slug', updates.destination_slug)
            .maybeSingle();
          updatePayload.destination_id = dData?.id || null;
        } else {
          updatePayload.destination_id = null;
        }
      }

      if (isUuid) {
        await supabase.from('blog_posts').update(updatePayload).eq('id', id);
      } else {
        await supabase.from('blog_posts').update(updatePayload).eq('slug', existing?.slug || id);
      }
    } catch (e) {
      console.error('Failed to update blog in Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'BLOG_UPDATED',
    id,
    `Updated blog post "${updated.title_en}"`
  );

  return updated;
}

export async function deleteAdminBlog(
  id: string,
  adminEmail = 'admin@traversebd.com'
): Promise<boolean> {
  const index = adminStore.blogs.findIndex((b) => b.id === id || b.slug === id);
  const deleted = index !== -1 ? adminStore.blogs.splice(index, 1)[0] : null;

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (isUuid) {
        await supabase.from('blog_posts').delete().eq('id', id);
      } else {
        await supabase.from('blog_posts').delete().eq('slug', deleted?.slug || id);
      }
    } catch (e) {
      console.error('Failed to delete blog from Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'BLOG_DELETED',
    id,
    `Deleted blog post "${deleted?.title_en || id}"`
  );

  return true;
}

export async function toggleBlogStatus(
  id: string,
  adminEmail = 'admin@traversebd.com'
): Promise<BlogItem | null> {
  const blog = adminStore.blogs.find((b) => b.id === id || b.slug === id);
  const newStatus = (blog?.status || 'published') === 'draft' ? 'published' : 'draft';

  if (blog) {
    blog.status = newStatus;
  }

  const supabase = getAdminClient();
  if (supabase) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const updateData = { status: newStatus, updated_at: new Date().toISOString() };
      if (isUuid) {
        await supabase.from('blog_posts').update(updateData).eq('id', id);
      } else {
        await supabase.from('blog_posts').update(updateData).eq('slug', blog?.slug || id);
      }
    } catch (e) {
      console.error('Failed to toggle blog status in Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'BLOG_STATUS_TOGGLED',
    id,
    `Toggled blog post "${blog?.title_en || id}" status to ${newStatus}`
  );

  return blog || null;
}
