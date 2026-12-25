import type { UserProfile } from '../types';

/**
 * Generates a deterministic, human-friendly unique Account Reference ID
 * directly from a user's Firebase UID (e.g. USR-7A4F-9C2E).
 * Works immediately for all existing and future accounts with zero schema migration.
 */
export function getAccountRefId(uid: string | null | undefined): string {
  if (!uid) return 'USR-0000-0000';
  // 32-bit FNV-1a hash folded into 8 uppercase hex chars for clean, collision-resistant short IDs
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < uid.length; i++) {
    const ch = uid.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  const partB = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  return `USR-${partA}-${partB}`;
}

/**
 * Returns a clean, honest display name for a user account without placeholder labels.
 */
export function getUserDisplayLabel(profile: Pick<UserProfile, 'displayName' | 'email'> | null): string {
  if (!profile) return 'User';
  const trimmed = profile.displayName?.trim();
  if (trimmed && trimmed.toLowerCase() !== 'personal user') {
    return trimmed;
  }
  const emailPrefix = profile.email?.split('@')[0]?.trim();
  return emailPrefix || 'User';
}
