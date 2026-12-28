import type { SessionUser, UserProfile } from '@obnovimo/shared';
import type { Prisma, User } from '../generated/prisma/client.js';

export function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roles,
    status: user.status,
    emailVerified: user.emailVerifiedAt !== null,
    deletionScheduledFor: user.deletionScheduledFor?.toISOString() ?? null,
  };
}

export const USER_PROFILE_INCLUDE = {
  familyProfile: true,
  consents: {
    include: { project: { select: { title: true } } },
    orderBy: { grantedAt: 'desc' },
  },
} satisfies Prisma.UserInclude;

type ProfileRow = Prisma.UserGetPayload<{ include: typeof USER_PROFILE_INCLUDE }>;

export function toUserProfile(user: ProfileRow): UserProfile {
  return {
    ...toSessionUser(user),
    phone: user.familyProfile?.phone ?? null,
    contactHours: user.familyProfile?.contactHours ?? null,
    remindersEnabled: user.remindersEnabled,
    createdAt: user.createdAt.toISOString(),
    consents: user.consents.map(({ type, version, project, grantedAt, withdrawnAt }) => ({
      type,
      version,
      projectTitle: project?.title ?? null,
      grantedAt: grantedAt.toISOString(),
      withdrawnAt: withdrawnAt?.toISOString() ?? null,
    })),
  };
}
