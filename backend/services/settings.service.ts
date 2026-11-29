import { createServerClient } from '@backend/database/server';
import { getAdminClient } from '@backend/database/admin';
import { SiteSetting } from '@backend/types/database.types';
import { MOCK_SETTINGS } from '@backend/data/mock-data';
import { adminStore } from '@backend/data/admin-mock-data';

export async function getSiteSettings() {
  const supabase = getAdminClient() || createServerClient();

  if (supabase) {
    try {
      const { data, error } = await supabase.from('site_settings').select('*');
      if (!error && data && data.length > 0) {
        const settingsMap: Record<string, any> = {};
        (data as SiteSetting[]).forEach((item) => {
          settingsMap[item.key] = item.value;
        });

        const globalSettings = (settingsMap['global_settings'] as Record<string, any>) || {};
        const merged = {
          ...adminStore.siteSettings,
          ...globalSettings,
        };

        if (settingsMap['contact_info']) {
          if (settingsMap['contact_info'].phone && !merged.phone_hotline) merged.phone_hotline = settingsMap['contact_info'].phone;
          if (settingsMap['contact_info'].email && !merged.contact_email) merged.contact_email = settingsMap['contact_info'].email;
        }
        if (settingsMap['whatsapp_config']) {
          if (settingsMap['whatsapp_config'].number && !merged.whatsapp_number) merged.whatsapp_number = settingsMap['whatsapp_config'].number;
        }
        if (settingsMap['social_links']) {
          if (settingsMap['social_links'].facebook && !merged.social_facebook) merged.social_facebook = settingsMap['social_links'].facebook;
          if (settingsMap['social_links'].instagram && !merged.social_instagram) merged.social_instagram = settingsMap['social_links'].instagram;
          if (settingsMap['social_links'].youtube && !merged.social_youtube) merged.social_youtube = settingsMap['social_links'].youtube;
        }

        adminStore.siteSettings = merged as any;

        return {
          data: merged,
          error: null,
          source: 'supabase' as const,
        };
      }
    } catch {
      // Fallback
    }
  }

  return { data: adminStore.siteSettings || MOCK_SETTINGS, error: null, source: 'local' as const };
}

export async function getSettingByKey(key: string) {
  const supabase = getAdminClient() || createServerClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', key)
        .maybeSingle();

      if (!error && data) {
        return { data: data.value, error: null, source: 'supabase' as const };
      }
    } catch {
      // Fallback
    }
  }

  const localVal = MOCK_SETTINGS[key] ?? null;
  return {
    data: localVal,
    error: localVal ? null : `Setting key '${key}' not found`,
    source: 'local' as const,
  };
}
