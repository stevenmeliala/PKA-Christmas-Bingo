export const PLAYER_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export const PLAYER_CODE_REGEX = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

export function normalizePlayerCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidPlayerCode(raw: string): boolean {
  return PLAYER_CODE_REGEX.test(normalizePlayerCode(raw));
}
