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
        .maybeSingle();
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
  const supabase = getAdminClient();
  let currentFromDb: Partial<SiteSettings> = {};

  if (supabase) {
    try {
      const { data } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'global_settings')
        .maybeSingle();
      if (data?.value) {
        currentFromDb = data.value;
      }
    } catch {
      // fallback
    }
  }

  const updated: SiteSettings = {
    ...adminStore.siteSettings,
    ...currentFromDb,
    ...updates,
  };
  adminStore.siteSettings = updated;

  if (supabase) {
    try {
      const { error } = await supabase.from('site_settings').upsert({
        key: 'global_settings',
        value: updated,
        description: 'Global site settings and homepage hero configuration',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'key' });

      if (error) {
        console.error('Failed to sync settings to Supabase:', error);
        throw new Error(`Failed to save settings to database: ${error.message}`);
      }
    } catch (e: any) {
      console.error('Failed to sync settings to Supabase', e);
      throw e;
    }
  }

  adminStore.addAuditLog(
    adminEmail,
    'ADMIN',
    'SETTINGS_UPDATED',
    'global_settings',
    'Updated website operations, hotline, and hero settings'
  );

  return updated;
}
