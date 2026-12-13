import { emailField, line, weakPasswordReason, z } from '@obnovimo/shared/schemas';
import { hashPassword } from '../auth/password.service.js';
import type { PrismaClient } from '../generated/prisma/client.js';

/**
 * Administrators can only be added and removed by somebody with access to the server. There is no
 * button for it in the application, so a stolen administrator's session can't create more.
 */

const passwordSchema = z
  .string()
  .min(12, 'Lozinka administratora mora imati najmanje 12 znakova.')
  .max(128);

export async function createAdmin(
  prisma: PrismaClient,
  emailInput: string,
  nameInput: string | undefined,
  readPassword: () => Promise<string>,
): Promise<string> {
  const email = emailField.parse(emailInput);
  const existing = await prisma.user.findUnique({
    where: { email },
    include: { organization: { select: { id: true } }, _count: { select: { projects: true } } },
  });

  if (existing) {
    if (existing.roles.includes('ADMIN')) {
      return `${email} is already an administrator.`;
    }
    if (existing._count.projects > 0 || existing.organization) {
      throw new Error(
        'This account has its own reconstruction project or organization. Nobody should review ' +
          'their own content, so create a separate account for administration.',
      );
    }
    if (existing.status !== 'ACTIVE') {
      throw new Error('This account is suspended or waiting to be deleted.');
    }
    // Anybody can open an account with somebody else's address. Without this check, whoever
    // registered the future administrator's address first would receive the rights.
    if (!existing.emailVerifiedAt) {
      throw new Error(
        'The address of this account was never verified, so the account may belong to somebody ' +
          'else. Set a new password with "Zaboravljena lozinka" on the site. That proves the ' +
          'address is yours and signs out everybody else. Then run this command again.',
      );
    }
    await prisma.$transaction([
      prisma.user.update({ where: { id: existing.id }, data: { roles: { push: 'ADMIN' } } }),
      prisma.auditLog.create({
        data: { action: 'ADMIN_GRANTED_ON_SERVER', entityType: 'User', entityId: existing.id },
      }),
    ]);
    return `${email} is now an administrator. The password stays the same.`;
  }

  const displayName = line(2, 60).parse(nameInput ?? '');
  const password = passwordSchema.parse(await readPassword());
  const weakness = weakPasswordReason(password, email);
  if (weakness) throw new Error(weakness);

  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        displayName,
        passwordHash,
        roles: ['ADMIN'],
        // Whoever can run this command has decided that the address is right.
        emailVerifiedAt: new Date(),
      },
    });
    await tx.auditLog.create({
      data: { action: 'ADMIN_CREATED_ON_SERVER', entityType: 'User', entityId: user.id },
    });
  });
  return `Administrator ${email} created. Sign in at /prijava.`;
}

export async function revokeAdmin(prisma: PrismaClient, emailInput: string): Promise<string> {
  const email = emailField.parse(emailInput);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.roles.includes('ADMIN')) throw new Error(`${email} is not an administrator.`);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { roles: user.roles.filter((role) => role !== 'ADMIN') },
    }),
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'ADMIN_REVOKED' },
    }),
    prisma.auditLog.create({
      data: { action: 'ADMIN_REVOKED_ON_SERVER', entityType: 'User', entityId: user.id },
    }),
  ]);
  return `${email} is no longer an administrator.`;
}

export async function listAdmins(prisma: PrismaClient): Promise<string> {
  const admins = await prisma.user.findMany({
    where: { roles: { has: 'ADMIN' } },
    orderBy: { createdAt: 'asc' },
  });
  if (admins.length === 0) return 'There are no administrators yet.';
  return admins
    .map(
      ({ email, displayName, lastLoginAt }) =>
        `${email}  ${displayName}  last sign-in: ${lastLoginAt?.toISOString() ?? 'never'}`,
    )
    .join('\n');
}
