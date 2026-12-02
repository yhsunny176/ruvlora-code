import { z } from 'zod';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BD_LOCAL_PHONE_REGEX = /^01[3-9]\d{8}$/;
const BD_INTL_PHONE_REGEX = /^(?:\+?88)(01[3-9]\d{8})$/;

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasUpper: boolean;
    hasSymbol: boolean;
  };
}

export type LoginIdentifier = { type: 'email'; value: string } | { type: 'phone'; value: string };

/**
 * Normalizes Bangladesh mobile numbers (`017...`, `88017...`, `+88017...`)
 * into canonical E.164 format (`+8801XXXXXXXXX`). Returns `null` if invalid.
 */
export function normalizeBdPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s()-]/g, '');
  if (!cleaned) {
    return null;
  }

  if (BD_LOCAL_PHONE_REGEX.test(cleaned)) {
    return `+88${cleaned}`;
  }

  const intlMatch = cleaned.match(BD_INTL_PHONE_REGEX);
  if (intlMatch?.[1]) {
    return `+88${intlMatch[1]}`;
  }

  return null;
}

/**
 * Parses a single storefront login field as either an email address or a Bangladesh phone number.
 */
export function parseLoginIdentifier(raw: string): LoginIdentifier | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    if (lower.length <= 255 && EMAIL_REGEX.test(lower)) {
      return { type: 'email', value: lower };
    }
    return null;
  }

  const phone = normalizeBdPhone(trimmed);
  if (phone) {
    return { type: 'phone', value: phone };
  }

  return null;
}

/**
 * Evaluates password complexity for UI feedback and validation helpers.
 */
export function evaluatePasswordStrength(password: string, minLength = 8): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= minLength,
    hasLetter: /[A-Za-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasUpper: /[A-Z]/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!password) {
    return { score: 0, label: 'Weak', checks };
  }

  let points = 0;
  if (checks.minLength) points += 1;
  if (checks.hasLetter && checks.hasNumber) points += 1;
  if (checks.hasUpper && /[a-z]/.test(password)) points += 1;
  if (checks.hasSymbol || password.length >= 12) points += 1;

  const score = Math.min(4, points) as 0 | 1 | 2 | 3 | 4;
  const labelMap: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    0: 'Weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };

  return { score, label: labelMap[score], checks };
}

/**
 * Restricts post-login redirect targets to safe relative paths on the same origin.
 * Prevents open-redirect phishing (`https://evil.com`, `//evil.com`, `/\evil.com`, `javascript:`).
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw) {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) {
    return fallback;
  }
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 31 || code === 127 || code === 92) {
      return fallback;
    }
  }

  return trimmed;
}

const CustomerPasswordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must not exceed 128 characters')
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: 'Password must include at least one letter and one number',
  });

const AdminPasswordField = z
  .string()
  .min(12, 'Admin password must be at least 12 characters')
  .max(128, 'Password must not exceed 128 characters')
  .refine(
    (val) => /[A-Z]/.test(val) && /[a-z]/.test(val) && /\d/.test(val) && /[^A-Za-z0-9]/.test(val),
    {
      message: 'Admin password must include uppercase, lowercase, number, and symbol',
    },
  );

export const CustomerLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Enter your email address or phone number')
    .refine((val) => parseLoginIdentifier(val) !== null, {
      message: 'Enter a valid email address or Bangladesh phone number (01XXXXXXXXX)',
    }),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(128, 'Password must not exceed 128 characters'),
  rememberMe: z.boolean().default(false),
  turnstileToken: z.string().min(10).optional(),
});

export const CustomerRegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must not exceed 120 characters'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email address')
      .max(255, 'Email must not exceed 255 characters'),
    phone: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || normalizeBdPhone(val) !== null, {
        message: 'Enter a valid Bangladesh mobile number (e.g. 01712345678)',
      }),
    password: CustomerPasswordField,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.literal(true, {
      message: 'Please accept the Terms & Privacy Policy to create an account',
    }),
    turnstileToken: z.string().min(10).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

/**
 * Authenticated storefront profile update (`PATCH /auth/profile`).
 * `phone` is optional: omit to keep the current number, send `''` to remove it,
 * or send any Bangladesh mobile format (`017...`, `88017...`, `+88017...`).
 */
export const CustomerProfileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must not exceed 100 characters'),
  phone: z
    .string()
    .trim()
    .max(20, 'Enter a valid Bangladesh mobile number (e.g. 01712345678)')
    .optional()
    .refine((val) => !val || normalizeBdPhone(val) !== null, {
      message: 'Enter a valid Bangladesh mobile number (e.g. 01712345678)',
    }),
});

export const AdminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid admin email address').max(255),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(128, 'Password must not exceed 128 characters'),
  rememberMe: z.boolean().default(false),
  turnstileToken: z.string().min(10).optional(),
});

export const TotpCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

/** Sign-in code step; `rememberDevice` skips the code on this browser for 30 days. */
export const AdminMfaVerifySchema = TotpCodeSchema.extend({
  rememberDevice: z.boolean().default(false),
});

/** Turning two-factor off on the Account page needs the current password. */
export const AdminMfaDisableSchema = z.object({
  password: z
    .string()
    .min(1, 'Enter your current password')
    .max(128, 'Password must not exceed 128 characters'),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  turnstileToken: z.string().min(10).optional(),
});

export const ResetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Reset token is invalid or expired'),
    password: CustomerPasswordField,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const AdminResetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Reset token is invalid or expired'),
    password: AdminPasswordField,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
