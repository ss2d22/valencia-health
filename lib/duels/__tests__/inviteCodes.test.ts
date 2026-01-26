import {
  generateInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
} from '../inviteCodes';

describe('Invite Codes', () => {
  describe('generateInviteCode', () => {
    it('should generate a code with correct format', () => {
      const code = generateInviteCode();

      // Should be in format XXXX-XXXX
      expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
    });

    it('should generate unique codes', () => {
      const codes = new Set();
      const iterations = 1000;

      for (let i = 0; i < iterations; i++) {
        codes.add(generateInviteCode());
      }

      // Should have generated mostly unique codes
      // Allow for some collisions (< 1%)
      expect(codes.size).toBeGreaterThan(iterations * 0.99);
    });

    it('should not contain ambiguous characters', () => {
      const ambiguousChars = ['0', 'O', '1', 'I', 'L'];

      for (let i = 0; i < 100; i++) {
        const code = generateInviteCode();

        for (const char of ambiguousChars) {
          expect(code).not.toContain(char);
        }
      }
    });

    it('should be exactly 9 characters (including hyphen)', () => {
      const code = generateInviteCode();
      expect(code.length).toBe(9);
    });
  });

  describe('isValidInviteCode', () => {
    it('should validate correct format', () => {
      expect(isValidInviteCode('ABCD-EFGH')).toBe(true);
      expect(isValidInviteCode('2345-6789')).toBe(true);
      expect(isValidInviteCode('AB34-CD56')).toBe(true);
    });

    it('should accept codes without hyphen', () => {
      expect(isValidInviteCode('ABCDEFGH')).toBe(true);
    });

    it('should reject empty strings', () => {
      expect(isValidInviteCode('')).toBe(false);
    });

    it('should reject codes with wrong length', () => {
      expect(isValidInviteCode('ABC')).toBe(false);
      expect(isValidInviteCode('ABCD-EFGHIJ')).toBe(false);
    });

    it('should reject codes with invalid characters', () => {
      expect(isValidInviteCode('ABCD-0FGH')).toBe(false); // Contains 0
      expect(isValidInviteCode('ABCD-OFGH')).toBe(false); // Contains O
      expect(isValidInviteCode('ABCD-1FGH')).toBe(false); // Contains 1
      expect(isValidInviteCode('ABCD-IFGH')).toBe(false); // Contains I
      expect(isValidInviteCode('ABCD-LFGH')).toBe(false); // Contains L
    });

    it('should reject codes with special characters', () => {
      expect(isValidInviteCode('ABCD-EF@H')).toBe(false);
      expect(isValidInviteCode('ABCD-EF!H')).toBe(false);
      expect(isValidInviteCode('ABCD EF H')).toBe(false);
    });

    it('should be case-insensitive', () => {
      expect(isValidInviteCode('abcd-efgh')).toBe(true);
      expect(isValidInviteCode('AbCd-EfGh')).toBe(true);
    });
  });

  describe('normalizeInviteCode', () => {
    it('should convert to uppercase', () => {
      expect(normalizeInviteCode('abcd-efgh')).toBe('ABCD-EFGH');
      expect(normalizeInviteCode('AbCd-EfGh')).toBe('ABCD-EFGH');
    });

    it('should add hyphen if missing', () => {
      expect(normalizeInviteCode('ABCDEFGH')).toBe('ABCD-EFGH');
      expect(normalizeInviteCode('abcdefgh')).toBe('ABCD-EFGH');
    });

    it('should fix misplaced hyphens', () => {
      expect(normalizeInviteCode('AB-CDEFGH')).toBe('ABCD-EFGH');
      expect(normalizeInviteCode('ABC-DEFGH')).toBe('ABCD-EFGH');
      expect(normalizeInviteCode('ABCDE-FGH')).toBe('ABCD-EFGH');
    });

    it('should remove multiple hyphens', () => {
      expect(normalizeInviteCode('AB-CD-EF-GH')).toBe('ABCD-EFGH');
    });

    it('should handle short inputs', () => {
      expect(normalizeInviteCode('ABC')).toBe('ABC');
      expect(normalizeInviteCode('AB')).toBe('AB');
    });

    it('should handle exactly 4 characters', () => {
      expect(normalizeInviteCode('ABCD')).toBe('ABCD');
    });

    it('should trim extra characters', () => {
      expect(normalizeInviteCode('ABCDEFGHIJK')).toBe('ABCD-EFGHIJK');
    });
  });

  describe('Edge Cases', () => {
    it('should handle null/undefined gracefully', () => {
      expect(isValidInviteCode(null as any)).toBe(false);
      expect(isValidInviteCode(undefined as any)).toBe(false);
    });

    it('should handle numbers as input', () => {
      expect(isValidInviteCode(12345678 as any)).toBe(false);
    });

    it('should handle objects as input', () => {
      expect(isValidInviteCode({} as any)).toBe(false);
    });
  });

  describe('Real-world Scenarios', () => {
    it('should accept generated codes', () => {
      for (let i = 0; i < 100; i++) {
        const code = generateInviteCode();
        expect(isValidInviteCode(code)).toBe(true);
      }
    });

    it('should normalize user input correctly', () => {
      // User might type without hyphen
      expect(normalizeInviteCode('abcdefgh')).toBe('ABCD-EFGH');

      // User might type with wrong case
      expect(normalizeInviteCode('AbCd-EfGh')).toBe('ABCD-EFGH');

      // User might add extra spaces
      expect(normalizeInviteCode('ABCD - EFGH')).toBe('ABCD-EFGH');
    });

    it('should validate normalized codes', () => {
      const inputs = ['abcdefgh', 'AbCd-EfGh', 'ABCD-EFGH'];

      for (const input of inputs) {
        const normalized = normalizeInviteCode(input);
        expect(isValidInviteCode(normalized)).toBe(true);
      }
    });
  });
});
