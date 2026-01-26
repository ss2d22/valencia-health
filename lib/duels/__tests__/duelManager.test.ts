import {
  createDuel,
  joinDuel,
  getUserDuels,
  leaveDuel,
  getOpponent,
  type DuelWithProfiles,
} from '../duelManager';
import { supabase } from '@/lib/supabase/client';
import * as inviteCodes from '../inviteCodes';

// Mock dependencies
jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

jest.mock('../inviteCodes');

describe('DuelManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createDuel', () => {
    it('creates a duel with unique invite code', async () => {
      const mockInviteCode = 'ABCD-EFGH';
      (inviteCodes.generateInviteCode as jest.Mock).mockReturnValue(mockInviteCode);

      const mockDuelData = {
        id: 'duel-123',
        invite_code: mockInviteCode,
        member_a: 'user-123',
        member_b: null,
        status: 'pending',
        started_at: null,
        created_at: '2024-01-26',
      };

      // Mock checking for existing code (no collision)
      (supabase.from as jest.Mock).mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: null, error: null }),
      });

      // Mock insert
      (supabase.from as jest.Mock).mockReturnValueOnce({
        insert: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuelData, error: null }),
      });

      const result = await createDuel('user-123');

      expect(result).toEqual({
        id: 'duel-123',
        inviteCode: mockInviteCode,
        userAId: 'user-123',
        userBId: null,
        status: 'pending',
        startedAt: null,
        createdAt: '2024-01-26',
      });

      expect(inviteCodes.generateInviteCode).toHaveBeenCalled();
    });

    it('retries when invite code collides', async () => {
      const firstCode = 'ABCD-EFGH';
      const secondCode = 'IJKL-MNOP';

      (inviteCodes.generateInviteCode as jest.Mock)
        .mockReturnValueOnce(firstCode)
        .mockReturnValueOnce(secondCode);

      const mockDuelData = {
        id: 'duel-123',
        invite_code: secondCode,
        member_a: 'user-123',
        member_b: null,
        status: 'pending',
        started_at: null,
        created_at: '2024-01-26',
      };

      // First check: code exists
      (supabase.from as jest.Mock).mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: { id: 'existing' }, error: null }),
      });

      // Second check: code is available
      (supabase.from as jest.Mock).mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: null, error: null }),
      });

      // Insert with second code
      (supabase.from as jest.Mock).mockReturnValueOnce({
        insert: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuelData, error: null }),
      });

      const result = await createDuel('user-123');

      expect(result.inviteCode).toBe(secondCode);
      expect(inviteCodes.generateInviteCode).toHaveBeenCalledTimes(2);
    });

    it('throws error after max attempts', async () => {
      (inviteCodes.generateInviteCode as jest.Mock).mockReturnValue('CODE-1234');

      // Always return existing code
      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: { id: 'existing' }, error: null }),
      });

      await expect(createDuel('user-123')).rejects.toThrow(
        'Failed to generate unique invite code'
      );

      expect(inviteCodes.generateInviteCode).toHaveBeenCalledTimes(10);
    });
  });

  describe('joinDuel', () => {
    it('joins a pending duel successfully', async () => {
      const mockCode = 'ABCD-EFGH';
      const normalizedCode = 'ABCDEFGH';

      (inviteCodes.normalizeInviteCode as jest.Mock).mockReturnValue(normalizedCode);
      (inviteCodes.isValidInviteCode as jest.Mock).mockReturnValue(true);

      const mockDuel = {
        id: 'duel-123',
        invite_code: normalizedCode,
        member_a: 'user-456',
        member_b: null,
        status: 'pending',
        created_at: new Date().toISOString(),
      };

      // Mock finding duel
      (supabase.from as jest.Mock).mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuel, error: null }),
      });

      // Mock update
      (supabase.from as jest.Mock).mockReturnValueOnce({
        update: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ error: null }),
      });

      await expect(joinDuel('user-123', mockCode)).resolves.not.toThrow();

      expect(inviteCodes.normalizeInviteCode).toHaveBeenCalledWith(mockCode);
      expect(inviteCodes.isValidInviteCode).toHaveBeenCalledWith(normalizedCode);
    });

    it('throws error for invalid code format', async () => {
      (inviteCodes.normalizeInviteCode as jest.Mock).mockReturnValue('INVALID');
      (inviteCodes.isValidInviteCode as jest.Mock).mockReturnValue(false);

      await expect(joinDuel('user-123', 'INVALID')).rejects.toThrow(
        'Invalid invite code format'
      );
    });

    it('throws error when duel not found', async () => {
      (inviteCodes.normalizeInviteCode as jest.Mock).mockReturnValue('ABCDEFGH');
      (inviteCodes.isValidInviteCode as jest.Mock).mockReturnValue(true);

      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
      });

      await expect(joinDuel('user-123', 'ABCD-EFGH')).rejects.toThrow();
    });

    it('throws error when duel is already full', async () => {
      (inviteCodes.normalizeInviteCode as jest.Mock).mockReturnValue('ABCDEFGH');
      (inviteCodes.isValidInviteCode as jest.Mock).mockReturnValue(true);

      const mockFullDuel = {
        id: 'duel-123',
        invite_code: 'ABCDEFGH',
        member_a: 'user-456',
        member_b: 'user-789', // Already has a second user
        status: 'active',
        created_at: new Date().toISOString(),
      };

      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockFullDuel, error: null }),
      });

      await expect(joinDuel('user-123', 'ABCD-EFGH')).rejects.toThrow(
        'Duel is already full'
      );
    });

    it('throws error when joining own duel', async () => {
      (inviteCodes.normalizeInviteCode as jest.Mock).mockReturnValue('ABCDEFGH');
      (inviteCodes.isValidInviteCode as jest.Mock).mockReturnValue(true);

      const mockDuel = {
        id: 'duel-123',
        invite_code: 'ABCDEFGH',
        member_a: 'user-123', // Same as joining user
        member_b: null,
        status: 'pending',
        created_at: new Date().toISOString(),
      };

      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuel, error: null }),
      });

      await expect(joinDuel('user-123', 'ABCD-EFGH')).rejects.toThrow(
        'Cannot join your own duel'
      );
    });
  });

  describe('getUserDuels', () => {
    it('returns all duels for a user', async () => {
      const mockDuels = [
        {
          id: 'duel-1',
          invite_code: 'ABCD-EFGH',
          member_a: 'user-123',
          member_b: 'user-456',
          status: 'active',
          started_at: '2024-01-26',
          created_at: '2024-01-26',
          user_a: {
            id: 'user-123',
            display_name: 'User A',
          },
          user_b: {
            id: 'user-456',
            display_name: 'User B',
          },
        },
      ];

      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        or: jest.fn().mockReturnThis(),
        in: jest.fn().mockReturnThis(),
        order: jest.fn().mockResolvedValue({ data: mockDuels, error: null }),
      });

      const result = await getUserDuels('user-123');

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 'duel-1',
        inviteCode: 'ABCD-EFGH',
        userAId: 'user-123',
        userBId: 'user-456',
        status: 'active',
        startedAt: '2024-01-26',
        createdAt: '2024-01-26',
        userA: {
          id: 'user-123',
          displayName: 'User A',
        },
        userB: {
          id: 'user-456',
          displayName: 'User B',
        },
      });
    });

    it('returns empty array when no duels found', async () => {
      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        or: jest.fn().mockReturnThis(),
        in: jest.fn().mockReturnThis(),
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      });

      const result = await getUserDuels('user-123');

      expect(result).toEqual([]);
    });
  });

  describe('leaveDuel', () => {
    it('deletes pending duel', async () => {
      const mockDuel = {
        id: 'duel-123',
        status: 'pending',
        member_a: 'user-123',
        member_b: null,
      };

      (supabase.from as jest.Mock).mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuel, error: null }),
      });

      (supabase.from as jest.Mock).mockReturnValueOnce({
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ error: null }),
      });

      await expect(leaveDuel('user-123', 'duel-123')).resolves.not.toThrow();
    });

    it('ends active duel', async () => {
      const mockDuel = {
        id: 'duel-123',
        status: 'active',
        member_a: 'user-123',
        member_b: 'user-456',
      };

      (supabase.from as jest.Mock).mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuel, error: null }),
      });

      (supabase.from as jest.Mock).mockReturnValueOnce({
        update: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ error: null }),
      });

      await expect(leaveDuel('user-123', 'duel-123')).resolves.not.toThrow();
    });

    it('throws error when user is not in duel', async () => {
      const mockDuel = {
        id: 'duel-123',
        status: 'active',
        member_a: 'user-456',
        member_b: 'user-789',
      };

      (supabase.from as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockDuel, error: null }),
      });

      await expect(leaveDuel('user-123', 'duel-123')).rejects.toThrow(
        'User is not part of this duel'
      );
    });
  });

  describe('getOpponent', () => {
    it('returns opponent profile when user is userA', () => {
      const mockDuel: DuelWithProfiles = {
        id: 'duel-123',
        inviteCode: 'ABCDEFGH',
        userAId: 'user-123',
        userBId: 'user-456',
        status: 'active',
        createdAt: '2024-01-26',
        startedAt: '2024-01-26',
        userA: {
          id: 'user-123',
          displayName: 'User A',
        },
        userB: {
          id: 'user-456',
          displayName: 'Opponent',
        },
      };

      const result = getOpponent('user-123', mockDuel);

      expect(result).toEqual({
        id: 'user-456',
        displayName: 'Opponent',
      });
    });

    it('returns opponent profile when user is userB', () => {
      const mockDuel: DuelWithProfiles = {
        id: 'duel-123',
        inviteCode: 'ABCDEFGH',
        userAId: 'user-456',
        userBId: 'user-123',
        status: 'active',
        createdAt: '2024-01-26',
        startedAt: '2024-01-26',
        userA: {
          id: 'user-456',
          displayName: 'Opponent',
        },
        userB: {
          id: 'user-123',
          displayName: 'User B',
        },
      };

      const result = getOpponent('user-123', mockDuel);

      expect(result).toEqual({
        id: 'user-456',
        displayName: 'Opponent',
      });
    });

    it('returns null when duel is pending', () => {
      const mockDuel: DuelWithProfiles = {
        id: 'duel-123',
        inviteCode: 'ABCDEFGH',
        userAId: 'user-123',
        userBId: null,
        status: 'pending',
        createdAt: '2024-01-26',
        startedAt: null,
        userA: {
          id: 'user-123',
          displayName: 'User A',
        },
        userB: null,
      };

      const result = getOpponent('user-123', mockDuel);

      expect(result).toBeNull();
    });
  });
});
