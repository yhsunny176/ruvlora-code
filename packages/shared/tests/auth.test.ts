import { describe, expect, it } from 'vitest';
import {
  AdminLoginSchema,
  AdminResetPasswordSchema,
  CustomerLoginSchema,
  CustomerProfileUpdateSchema,
  CustomerRegisterSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  TotpCodeSchema,
  evaluatePasswordStrength,
  normalizeBdPhone,
  parseLoginIdentifier,
  sanitizeRedirectPath,
} from '../src';

describe('Auth Zod Schemas & Security Utilities', () => {
  describe('normalizeBdPhone', () => {
    it('normalizes local, 880, and +880 Bangladesh phone numbers to E.164', () => {
      expect(normalizeBdPhone('01712345678')).toBe('+8801712345678');
      expect(normalizeBdPhone('01712-345 678')).toBe('+8801712345678');
      expect(normalizeBdPhone('8801819876543')).toBe('+8801819876543');
      expect(normalizeBdPhone('+880 1911-223344')).toBe('+8801911223344');
    });

    it('rejects invalid operator prefixes and malformed numbers', () => {
      expect(normalizeBdPhone('01212345678')).toBeNull();
      expect(normalizeBdPhone('0171234567')).toBeNull();
      expect(normalizeBdPhone('')).toBeNull();
      expect(normalizeBdPhone('not-a-phone')).toBeNull();
    });
  });

  describe('parseLoginIdentifier', () => {
    it('parses lowercased emails and normalized BD phone numbers from one input', () => {
      expect(parseLoginIdentifier('  Tanvir@Example.com ')).toEqual({
        type: 'email',
        value: 'tanvir@example.com',
      });
      expect(parseLoginIdentifier('01712-345678')).toEqual({
        type: 'phone',
        value: '+8801712345678',
      });
      expect(parseLoginIdentifier('invalid')).toBeNull();
      expect(parseLoginIdentifier('bad@email')).toBeNull();
    });
  });

  describe('evaluatePasswordStrength', () => {
    it('scores empty, weak, and strong passwords accurately', () => {
      expect(evaluatePasswordStrength('').score).toBe(0);
      expect(evaluatePasswordStrength('abc').label).toBe('Weak');
      expect(evaluatePasswordStrength('Ruvlora2026!').score).toBe(4);
      expect(evaluatePasswordStrength('Ruvlora2026!').label).toBe('Strong');
    });
  });

  describe('sanitizeRedirectPath', () => {
    it('permits safe internal paths and rejects open-redirect vectors', () => {
      expect(sanitizeRedirectPath('/account')).toBe('/account');
      expect(sanitizeRedirectPath('/orders?status=pending#top')).toBe('/orders?status=pending#top');

      expect(sanitizeRedirectPath('https://evil.com')).toBe('/');
      expect(sanitizeRedirectPath('//evil.com')).toBe('/');
      expect(sanitizeRedirectPath('/\\evil.com')).toBe('/');
      expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/');
      expect(sanitizeRedirectPath(undefined, '/login')).toBe('/login');
    });
  });

  describe('CustomerLoginSchema & CustomerRegisterSchema', () => {
    it('accepts email or phone in CustomerLoginSchema and defaults rememberMe to false', () => {
      const emailRes = CustomerLoginSchema.safeParse({
        identifier: 'shopper@ruvlora.com',
        password: 'Password1',
      });
      expect(emailRes.success).toBe(true);
      if (emailRes.success) {
        expect(emailRes.data.rememberMe).toBe(false);
      }

      const phoneRes = CustomerLoginSchema.safeParse({
        identifier: '01712345678',
        password: 'Password1',
        rememberMe: true,
      });
      expect(phoneRes.success).toBe(true);
    });

    it('enforces email and phone required, matching passwords, and terms on register', () => {
      const base = {
        fullName: 'Nusrat Jahan',
        email: 'Nusrat@Example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        acceptTerms: true,
      };
      const valid = CustomerRegisterSchema.safeParse({ ...base, phone: '01712345678' });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.email).toBe('nusrat@example.com');
      }

      expect(CustomerRegisterSchema.safeParse({ ...base, phone: '' }).success).toBe(false);
      expect(CustomerRegisterSchema.safeParse(base).success).toBe(false);

      const mismatch = CustomerRegisterSchema.safeParse({
        fullName: 'Nusrat Jahan',
        email: 'nusrat@example.com',
        phone: '01812345678',
        password: 'Password123',
        confirmPassword: 'DifferentPassword123',
        acceptTerms: true,
      });
      expect(mismatch.success).toBe(false);
    });
  });

  describe('CustomerProfileUpdateSchema', () => {
    it('accepts a trimmed full name with an optional, empty, or valid Bangladesh phone', () => {
      const nameOnly = CustomerProfileUpdateSchema.safeParse({ fullName: '  Nusrat Jahan  ' });
      expect(nameOnly.success).toBe(true);
      if (nameOnly.success) {
        expect(nameOnly.data.fullName).toBe('Nusrat Jahan');
        expect(nameOnly.data.phone).toBeUndefined();
      }

      expect(
        CustomerProfileUpdateSchema.safeParse({ fullName: 'Nusrat Jahan', phone: '' }).success,
      ).toBe(true);
      expect(
        CustomerProfileUpdateSchema.safeParse({ fullName: 'Nusrat Jahan', phone: '+8801712345678' })
          .success,
      ).toBe(true);
      expect(
        CustomerProfileUpdateSchema.safeParse({ fullName: 'Nusrat Jahan', phone: '01812-345678' })
          .success,
      ).toBe(true);
    });

    it('rejects out-of-range full names and invalid Bangladesh phone numbers', () => {
      expect(CustomerProfileUpdateSchema.safeParse({ fullName: 'N' }).success).toBe(false);
      expect(CustomerProfileUpdateSchema.safeParse({ fullName: '   ' }).success).toBe(false);
      expect(CustomerProfileUpdateSchema.safeParse({ fullName: 'a'.repeat(101) }).success).toBe(
        false,
      );
      expect(CustomerProfileUpdateSchema.safeParse({ fullName: 'a'.repeat(100) }).success).toBe(
        true,
      );

      const badPhone = CustomerProfileUpdateSchema.safeParse({
        fullName: 'Nusrat Jahan',
        phone: '01212345678',
      });
      expect(badPhone.success).toBe(false);
      if (!badPhone.success) {
        expect(badPhone.error.issues[0]?.path).toEqual(['phone']);
      }
    });
  });

  describe('Admin & Recovery Schemas', () => {
    it('validates AdminLoginSchema, TotpCodeSchema, ForgotPasswordSchema, and Reset schemas', () => {
      expect(
        AdminLoginSchema.safeParse({
          email: 'owner@ruvlora.com',
          password: 'AdminPassword123!',
        }).success,
      ).toBe(true);

      expect(TotpCodeSchema.safeParse({ code: '123456' }).success).toBe(true);
      expect(TotpCodeSchema.safeParse({ code: '12ab56' }).success).toBe(false);

      expect(ForgotPasswordSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);

      expect(
        ResetPasswordSchema.safeParse({
          token: 'a'.repeat(32),
          password: 'Password123',
          confirmPassword: 'Password123',
        }).success,
      ).toBe(true);

      expect(
        AdminResetPasswordSchema.safeParse({
          token: 'a'.repeat(32),
          password: 'weakpassword1',
          confirmPassword: 'weakpassword1',
        }).success,
      ).toBe(false);

      expect(
        AdminResetPasswordSchema.safeParse({
          token: 'a'.repeat(32),
          password: 'StrongAdminPassword!1',
          confirmPassword: 'StrongAdminPassword!1',
        }).success,
      ).toBe(true);
    });
  });
});
