/**
 * Duels module exports
 * Functions and hooks for managing health duels
 */

export {
  generateInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
  isInviteCodeAvailable,
} from './inviteCodes';

export {
  createDuel,
  joinDuel,
  getUserDuels,
  getDuelById,
  leaveDuel,
  getOpponent,
  type Duel,
  type DuelWithProfiles,
} from './duelManager';

export { useDuels } from './useDuels';
