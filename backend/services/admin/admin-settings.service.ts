import { adminStore, SiteSettings } from '@backend/data/admin-mock-data';
import { getAdminClient } from '@backend/database/admin';

export async function getAdminSettings(): Promise<SiteSettings> {
  const supabase = getAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('site_settings')
        .select('*')
        .eq('key', 'global_settings')
        .single();
      if (!error && data?.value) {
        adminStore.siteSettings = {
          ...adminStore.siteSettings,
          ...data.value,
        };
      }
    } catch {
      // fallback
    }
  }
  return adminStore.siteSettings;
}

export async function updateAdminSettings(
  updates: Partial<SiteSettings>,
  adminEmail = 'admin@traversebd.com'
): Promise<SiteSettings> {
  adminStore.siteSettings = {
    ...adminStore.siteSettings,
    ...updates,
  };

  const supabase = getAdminClient();
  if (supabase) {
    try {
      await supabase.from('site_settings').upsert({
        key: 'global_settings',
        value: adminStore.siteSettings,
        description: 'Global site settings and homepage hero configuration',
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error('Failed to sync settings to Supabase', e);
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'SETTINGS_UPDATED',
    'global_settings',
    'Updated website operations, hotline, and hero settings'
  );

  return adminStore.siteSettings;
}
