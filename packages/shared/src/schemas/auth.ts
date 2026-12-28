import { LIMITS } from '../constants.js';
import { ACCOUNT_TYPES } from '../enums.js';
import { normalizeForSearch } from '../text.js';
import {
  emailField,
  line,
  optional,
  optionalPhoneField,
  requiredConsent,
  trapField,
} from './fields.js';
import { z } from './zod.js';

const COMMON_PASSWORDS = [
  '1234567890',
  '12345678910',
  '0123456789',
  '0987654321',
  'qwertyuiop',
  'qwertzuiop',
  'password123',
  'password1234',
  'lozinka123',
  'lozinka1234',
  'lozinka12345',
  'sifra12345',
  'obnovimobaric',
  'administrator',
];

/** Length matters most. Beyond that, only passwords that are guessed first are refused. */
export function weakPasswordReason(password: string, email?: string): string | null {
  // "Lozinka 123" and "LOZINKA-123" are the same guess.
  const plain = normalizeForSearch(password).replace(/ /g, '');
  if (COMMON_PASSWORDS.includes(plain) || new Set(password).size < 4) {
    return 'Ova lozinka se lako pogađa. Pokušajte sa nekoliko nepovezanih reči.';
  }
  if (email) {
    const lower = password.toLowerCase();
    if (lower === email.toLowerCase() || lower === email.toLowerCase().split('@')[0]) {
      return 'Lozinka ne može biti ista kao adresa e-pošte.';
    }
  }
  return null;
}

const newPassword = z.string().min(LIMITS.password.min).max(LIMITS.password.max);

function refuseWeakPassword(
  value: { password: string; email?: string },
  context: z.RefinementCtx,
): void {
  const reason = weakPasswordReason(value.password, value.email);
  if (reason) context.addIssue({ code: 'custom', path: ['password'], message: reason });
}

export const registerSchema = z
  .object({
    accountType: z.enum(ACCOUNT_TYPES),
    displayName: line(LIMITS.displayName.min, LIMITS.displayName.max),
    email: emailField,
    password: newPassword,
    phone: optionalPhoneField,
    contactHours: optional(line(0, 80)),
    acceptTerms: requiredConsent(
      'Za otvaranje naloga potrebno je da prihvatite uslove korišćenja.',
    ),
    acceptPrivacy: requiredConsent('Potvrdite da ste pročitali politiku privatnosti.'),
    trap: trapField,
  })
  .superRefine(refuseWeakPassword);
export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterData = z.output<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1).max(LIMITS.password.max),
});
export type LoginInput = z.input<typeof loginSchema>;

/** 32 random bytes in base64url. */
export const tokenField = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{43}$/,
    'Link nije ispravan ili nije potpun. Otvorite ga ponovo iz poruke.',
  );

export const verifyEmailSchema = z.object({ token: tokenField });

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z
  .object({ token: tokenField, password: newPassword })
  .superRefine(refuseWeakPassword);
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(LIMITS.password.max),
    password: newPassword,
  })
  .superRefine(refuseWeakPassword);
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  email: emailField,
  password: z.string().min(1).max(LIMITS.password.max),
});
export type ChangeEmailInput = z.input<typeof changeEmailSchema>;

export const updateProfileSchema = z.object({
  displayName: line(LIMITS.displayName.min, LIMITS.displayName.max),
  phone: optionalPhoneField,
  contactHours: optional(line(0, 80)),
});
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;

export const remindersSchema = z.object({ enabled: z.boolean() });

export const requestDeletionSchema = z.object({
  password: z.string().min(1).max(LIMITS.password.max),
});
