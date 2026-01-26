import { supabase } from '@/lib/supabase/client';
import { generateInviteCode, isValidInviteCode, normalizeInviteCode } from './inviteCodes';

/**
 * Duel Manager
 * Functions for creating, joining, and managing duels
 */

/**
 * Ensure user profile exists before duel operations
 * This is a safety check - the database trigger should create profiles automatically
 */
async function ensureProfileExists(userId: string): Promise<void> {
  // Check if profile exists
  const { data: profile, error: fetchError } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .single();

  if (profile && !fetchError) {
    return; // Profile exists
  }

  // Get user info from auth
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user || user.id !== userId) {
    throw new Error('Unable to verify user identity. Please sign in again.');
  }

  // Create profile
  const { error: insertError } = await supabase.from('profiles').upsert({
    id: userId,
    email: user.email || '',
    display_name: user.user_metadata?.display_name || user.email?.split('@')[0] || 'User',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  if (insertError) {
    console.error('[ensureProfileExists] Failed to create profile:', insertError);
    throw new Error('Failed to create user profile. Please try again.');
  }

  console.log('[ensureProfileExists] Profile created for user:', userId);
}

export interface Duel {
  id: string;
  inviteCode: string;
  userAId: string;
  userBId: string | null;
  status: 'pending' | 'active' | 'paused' | 'completed';
  createdAt: string;
  startedAt: string | null;
}

export interface DuelWithProfiles extends Duel {
  userA: {
    id: string;
    displayName: string;
  };
  userB: {
    id: string;
    displayName: string;
  } | null;
}

/**
 * Create a new duel and generate invite code
 * @param userId ID of the user creating the duel
 * @returns Created duel with invite code
 */
export async function createDuel(userId: string): Promise<Duel> {
  try {
    // Ensure profile exists before creating duel
    await ensureProfileExists(userId);

    // Generate unique invite code
    let inviteCode = generateInviteCode();
    let attempts = 0;
    const maxAttempts = 10;

    // Keep generating until we find an unused code
    while (attempts < maxAttempts) {
      const { data: existing } = await supabase
        .from('duels')
        .select('id')
        .eq('invite_code', inviteCode)
        .single();

      if (!existing) {
        // Code is available
        break;
      }

      // Try a new code
      inviteCode = generateInviteCode();
      attempts++;
    }

    if (attempts >= maxAttempts) {
      throw new Error('Failed to generate unique invite code');
    }

    // Create duel
    const { data, error } = await supabase
      .from('duels')
      .insert({
        invite_code: inviteCode,
        member_a: userId,
        member_b: null,
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('Failed to create duel');
    }

    return {
      id: data.id,
      inviteCode: data.invite_code,
      userAId: data.member_a,
      userBId: data.member_b,
      status: data.status,
      createdAt: data.created_at,
      startedAt: data.started_at,
    };
  } catch (error) {
    console.error('[createDuel] Error:', error);
    throw error;
  }
}

/**
 * Join an existing duel using invite code
 * @param userId ID of the user joining
 * @param inviteCode Invite code for the duel
 * @returns Updated duel
 */
export async function joinDuel(userId: string, inviteCode: string): Promise<Duel> {
  try {
    // Ensure profile exists before joining duel
    await ensureProfileExists(userId);

    // Validate invite code format
    if (!isValidInviteCode(inviteCode)) {
      throw new Error('Invalid invite code format');
    }

    const normalizedCode = normalizeInviteCode(inviteCode);

    // Find duel by invite code
    const { data: duel, error: findError } = await supabase
      .from('duels')
      .select('*')
      .eq('invite_code', normalizedCode)
      .single();

    if (findError || !duel) {
      throw new Error('Duel not found. Please check the invite code.');
    }

    // Check if duel is already full
    if (duel.member_b) {
      throw new Error('This duel is already full');
    }

    // Check if user is trying to join their own duel
    if (duel.member_a === userId) {
      throw new Error('You cannot join your own duel');
    }

    // Check if duel is expired (older than 7 days)
    const createdAt = new Date(duel.created_at);
    const now = new Date();
    const daysSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSinceCreation > 7) {
      throw new Error('This invite code has expired');
    }

    // Join duel
    const { data: updated, error: updateError } = await supabase
      .from('duels')
      .update({
        member_b: userId,
        status: 'active',
        started_at: new Date().toISOString(),
      })
      .eq('id', duel.id)
      .select()
      .single();

    if (updateError || !updated) {
      throw new Error('Failed to join duel');
    }

    return {
      id: updated.id,
      inviteCode: updated.invite_code,
      userAId: updated.member_a,
      userBId: updated.member_b,
      status: updated.status,
      createdAt: updated.created_at,
      startedAt: updated.started_at,
    };
  } catch (error) {
    console.error('[joinDuel] Error:', error);
    throw error;
  }
}

/**
 * Get user's active duels
 * @param userId User ID
 * @returns List of active duels with opponent profiles
 */
export async function getUserDuels(userId: string): Promise<DuelWithProfiles[]> {
  try {
    const { data, error } = await supabase
      .from('duels')
      .select(
        `
        *,
        user_a:profiles!member_a(id, display_name),
        user_b:profiles!member_b(id, display_name)
      `
      )
      .or(`member_a.eq.${userId},member_b.eq.${userId}`)
      .in('status', ['pending', 'active'])
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return (data || []).map((duel) => ({
      id: duel.id,
      inviteCode: duel.invite_code,
      userAId: duel.member_a,
      userBId: duel.member_b,
      status: duel.status,
      createdAt: duel.created_at,
      startedAt: duel.started_at,
      userA: {
        id: duel.user_a?.id || duel.member_a,
        displayName: duel.user_a?.display_name || 'Unknown',
      },
      userB: duel.user_b
        ? {
            id: duel.user_b.id,
            displayName: duel.user_b.display_name || 'Unknown',
          }
        : null,
    }));
  } catch (error) {
    console.error('[getUserDuels] Error:', error);
    throw error;
  }
}

/**
 * Get duel by ID
 * @param duelId Duel ID
 * @returns Duel with profiles or null
 */
export async function getDuelById(duelId: string): Promise<DuelWithProfiles | null> {
  try {
    const { data, error } = await supabase
      .from('duels')
      .select(
        `
        *,
        user_a:profiles!member_a(id, display_name),
        user_b:profiles!member_b(id, display_name)
      `
      )
      .eq('id', duelId)
      .single();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id,
      inviteCode: data.invite_code,
      userAId: data.member_a,
      userBId: data.member_b,
      status: data.status,
      createdAt: data.created_at,
      startedAt: data.started_at,
      userA: {
        id: data.user_a?.id || data.member_a,
        displayName: data.user_a?.display_name || 'Unknown',
      },
      userB: data.user_b
        ? {
            id: data.user_b.id,
            displayName: data.user_b.display_name || 'Unknown',
          }
        : null,
    };
  } catch (error) {
    console.error('[getDuelById] Error:', error);
    return null;
  }
}

/**
 * Leave/cancel a duel
 * If duel is pending, delete it
 * If duel is active, pause it
 * @param userId User ID
 * @param duelId Duel ID
 */
export async function leaveDuel(userId: string, duelId: string): Promise<void> {
  try {
    // Get duel
    const { data: duel, error: findError } = await supabase
      .from('duels')
      .select('*')
      .eq('id', duelId)
      .single();

    if (findError || !duel) {
      throw new Error('Duel not found');
    }

    // Check if user is part of the duel
    if (duel.member_a !== userId && duel.member_b !== userId) {
      throw new Error('You are not part of this duel');
    }

    if (duel.status === 'pending') {
      // Delete pending duel
      const { error: deleteError } = await supabase.from('duels').delete().eq('id', duelId);

      if (deleteError) {
        throw deleteError;
      }
    } else {
      // Pause active duel
      const { error: updateError } = await supabase
        .from('duels')
        .update({
          status: 'paused',
        })
        .eq('id', duelId);

      if (updateError) {
        throw updateError;
      }
    }
  } catch (error) {
    console.error('[leaveDuel] Error:', error);
    throw error;
  }
}

/**
 * Get opponent's info for a duel
 * @param userId Current user ID
 * @param duel Duel with profiles
 * @returns Opponent's profile or null
 */
export function getOpponent(
  userId: string,
  duel: DuelWithProfiles
): { id: string; displayName: string } | null {
  if (duel.userAId === userId) {
    return duel.userB;
  } else if (duel.userBId === userId) {
    return duel.userA;
  }
  return null;
}
