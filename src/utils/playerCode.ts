export const PLAYER_CODE_REGEX = /^\d{4}$/;

export function normalizePlayerCode(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function isValidPlayerCode(raw: string): boolean {
  return PLAYER_CODE_REGEX.test(normalizePlayerCode(raw));
}
