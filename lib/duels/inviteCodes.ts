const CHARSET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function generateInviteCode(): string {
  const length = 8;
  let code = '';

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * CHARSET.length);
    code += CHARSET[randomIndex];

    if (i === 3) {
      code += '-';
    }
  }

  return code;
}

export function isValidInviteCode(code: string): boolean {
  if (!code) {
    return false;
  }

  const normalized = code.replace(/-/g, '').toUpperCase();

  if (normalized.length !== 8) {
    return false;
  }

  for (const char of normalized) {
    if (!CHARSET.includes(char)) {
      return false;
    }
  }

  return true;
}

export function normalizeInviteCode(code: string): string {
  const cleaned = code.replace(/-/g, '').toUpperCase();

  if (cleaned.length >= 4) {
    return cleaned.slice(0, 4) + '-' + cleaned.slice(4);
  }

  return cleaned;
}

export async function isInviteCodeAvailable(code: string): Promise<boolean> {
  return true;
}
