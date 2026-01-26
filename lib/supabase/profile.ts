import { supabase } from './client';
import type { User } from '@supabase/supabase-js';

export interface Profile {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export async function ensureProfile(user: User): Promise<Profile | null> {
  if (!user) {
    console.warn('[ensureProfile] No user provided');
    return null;
  }

  try {
    const { data: existingProfile, error: fetchError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (existingProfile && !fetchError) {
      return mapProfileFromDb(existingProfile);
    }

    console.log('[ensureProfile] Creating profile for user:', user.id);

    const displayName =
      user.user_metadata?.display_name ||
      user.email?.split('@')[0] ||
      'User';

    const { data: newProfile, error: insertError } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        email: user.email || '',
        display_name: displayName,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      .select()
      .single();

    if (insertError) {
      console.error('[ensureProfile] Failed to create profile:', insertError);

      const { data: retryProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (retryProfile) {
        return mapProfileFromDb(retryProfile);
      }

      return null;
    }

    return mapProfileFromDb(newProfile);
  } catch (error) {
    console.error('[ensureProfile] Error:', error);
    return null;
  }
}

export async function getProfile(userId: string): Promise<Profile | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      return null;
    }

    return mapProfileFromDb(data);
  } catch (error) {
    console.error('[getProfile] Error:', error);
    return null;
  }
}

export async function updateProfile(
  userId: string,
  updates: Partial<Pick<Profile, 'displayName' | 'avatarUrl' | 'timezone'>>
): Promise<Profile | null> {
  try {
    const dbUpdates: Record<string, unknown> = {};

    if (updates.displayName !== undefined) {
      dbUpdates.display_name = updates.displayName;
    }
    if (updates.avatarUrl !== undefined) {
      dbUpdates.avatar_url = updates.avatarUrl;
    }
    if (updates.timezone !== undefined) {
      dbUpdates.timezone = updates.timezone;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(dbUpdates)
      .eq('id', userId)
      .select()
      .single();

    if (error || !data) {
      console.error('[updateProfile] Error:', error);
      return null;
    }

    return mapProfileFromDb(data);
  } catch (error) {
    console.error('[updateProfile] Error:', error);
    return null;
  }
}

function mapProfileFromDb(data: Record<string, unknown>): Profile {
  return {
    id: data.id as string,
    email: data.email as string,
    displayName: data.display_name as string | null,
    avatarUrl: data.avatar_url as string | null,
    timezone: data.timezone as string,
    createdAt: data.created_at as string,
    updatedAt: data.updated_at as string,
  };
}
