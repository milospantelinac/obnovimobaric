import { describe, expect, it } from 'vitest';
import {
  confirmContributionSchema,
  moderateProjectSchema,
  offerSchema,
  organizationSchema,
  projectContactSchema,
  projectDetailsSchema,
  projectDraftSchema,
  projectListQuerySchema,
  registerSchema,
  requirementSchema,
} from '../src/schemas/index.js';
import { z } from '../src/schemas/zod.js';

const ID = '7b0f2f0e-6a55-4d0e-9c9d-2b9f3a1f6a10';

it('does not generate code, which the Content-Security-Policy of the site would refuse', () => {
  expect(z.config().jitless).toBe(true);
});

function messages(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}): Record<string, string> {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]),
  );
}

describe('registration', () => {
  const valid = {
    accountType: 'FAMILY' as const,
    displayName: '  Porodica   Petrović ',
    email: ' Ime@Primer.RS ',
    password: 'tri crvena kišobrana',
    phone: '060/123-4567',
    contactHours: '',
    acceptTerms: true as const,
    acceptPrivacy: true as const,
  };

  it('normalizes what people type', () => {
    const data = registerSchema.parse(valid);
    expect(data.displayName).toBe('Porodica Petrović');
    expect(data.email).toBe('ime@primer.rs');
    expect(data.phone).toBe('+381601234567');
    expect(data.contactHours).toBeNull();
  });

  it('refuses passwords that are guessed first', () => {
    for (const password of ['lozinka123', 'Lozinka 123', 'aaaaaaaaaaaa', '1234567890']) {
      expect(messages(registerSchema.safeParse({ ...valid, password }))).toHaveProperty('password');
    }
  });

  it('refuses the e-mail address as a password', () => {
    const result = registerSchema.safeParse({ ...valid, password: 'Ime@primer.rs' });
    expect(messages(result).password).toMatch(/ista kao/);
  });

  it('explains missing consent in plain words', () => {
    const result = registerSchema.safeParse({ ...valid, acceptTerms: false });
    expect(messages(result).acceptTerms).toMatch(/uslove korišćenja/);
  });

  it('can never register an administrator', () => {
    expect(registerSchema.safeParse({ ...valid, accountType: 'ADMIN' }).success).toBe(false);
  });

  it('drops fields that nobody asked for', () => {
    const data = registerSchema.parse({
      ...valid,
      roles: ['ADMIN'],
      emailVerifiedAt: '2026-01-01',
    });
    expect(data).not.toHaveProperty('roles');
    expect(data).not.toHaveProperty('emailVerifiedAt');
  });

  it('catches programs that fill in every field', () => {
    expect(registerSchema.safeParse({ ...valid, trap: 'http://spam.example' }).success).toBe(false);
  });

  it('writes errors in Serbian, also for missing fields', () => {
    const result = registerSchema.safeParse({});
    expect(messages(result).email).toBe('Ovo polje je obavezno.');
    expect(messages(registerSchema.safeParse({ ...valid, email: 'nije-adresa' })).email).toMatch(
      /ispravnu adresu e-pošte/,
    );
    expect(messages(registerSchema.safeParse({ ...valid, phone: '123' })).phone).toMatch(
      /ispravan broj telefona/,
    );
  });
});

describe('project details', () => {
  const details = {
    settlementId: ID,
    title: 'Pomoć u obnovi porodične kuće',
    description: 'Oštećeni su svi prozori na prednjoj strani kuće i deo krova iznad dnevne sobe.',
    damageTypes: ['EXPLOSION'] as const,
    safetyAssessmentStatus: 'REQUIRED' as const,
    approximateLocation: 'blizu osnovne škole',
  };

  it('saves an unfinished draft, but does not publish it', () => {
    const unfinished = { ...details, description: '', damageTypes: [] };
    expect(projectDraftSchema.safeParse(unfinished).success).toBe(true);
    expect(Object.keys(messages(projectDetailsSchema.safeParse(unfinished)))).toEqual(
      expect.arrayContaining(['description', 'damageTypes']),
    );
  });

  it('keeps exact addresses, phone numbers and bank accounts out of public text', () => {
    expect(
      messages(projectDraftSchema.safeParse({ ...details, approximateLocation: 'Školska 12' }))
        .approximateLocation,
    ).toMatch(/bez kućnog broja/);
    expect(
      messages(
        projectDraftSchema.safeParse({ ...details, description: 'Zovite nas na 060 123 4567.' }),
      ).description,
    ).toMatch(/posebno polje/);
    expect(
      messages(
        projectDraftSchema.safeParse({ ...details, description: 'Uplate: 160-0000000012345-91' }),
      ).description,
    ).toMatch(/novčane donacije/);
  });

  it('removes invisible characters used to disguise text', () => {
    const data = projectDraftSchema.parse({ ...details, title: 'Pomoć‮ u​ obnovi' });
    expect(data.title).toBe('Pomoć u obnovi');
  });

  it('needs a number before it can be made public', () => {
    const contact = {
      displayName: 'Porodica Petrović',
      phone: '',
      preferredMethods: ['PHONE_CALL'] as const,
      publishPhone: true,
    };
    expect(messages(projectContactSchema.safeParse(contact)).phone).toMatch(/želite da objavite/);
    expect(projectContactSchema.safeParse({ ...contact, publishPhone: false }).success).toBe(true);
  });
});

describe('needs', () => {
  const material = {
    type: 'MATERIAL' as const,
    categoryId: ID,
    title: 'PVC prozor',
    priority: 'HIGH' as const,
    requiredQuantity: 4,
    unit: 'PIECE' as const,
    dimensions: '120 × 140 cm',
    condition: 'NEW_OR_REUSABLE' as const,
  };

  it('accepts the example from the specification', () => {
    expect(requirementSchema.safeParse(material).success).toBe(true);
  });

  it('does not accept half a window', () => {
    const result = requirementSchema.safeParse({ ...material, requiredQuantity: 2.5 });
    expect(messages(result).requiredQuantity).toMatch(/ceo broj/);
  });

  it('asks why something is urgent', () => {
    const result = requirementSchema.safeParse({ ...material, priority: 'URGENT' });
    expect(messages(result).urgencyCriterion).toMatch(/zbog čega/);
    expect(
      requirementSchema.safeParse({
        ...material,
        priority: 'URGENT',
        urgencyCriterion: 'EXPOSED_TO_WEATHER',
      }).success,
    ).toBe(true);
  });

  it('does not ask a service for a quantity', () => {
    expect(
      requirementSchema.safeParse({
        type: 'SERVICE',
        categoryId: ID,
        title: 'Montaža prozora',
        priority: 'NORMAL',
        workersNeeded: 2,
      }).success,
    ).toBe(true);
  });
});

describe('offers', () => {
  const offer = {
    donorName: 'Marko',
    description: 'Mogu da doniram 2 prozora.',
    privacyConsent: true as const,
  };

  it('need a way to reply, but either one will do', () => {
    expect(messages(offerSchema.safeParse(offer)).phone).toMatch(/telefona ili adresu/);
    expect(offerSchema.safeParse({ ...offer, phone: '060 123 4567', email: '' }).success).toBe(
      true,
    );
    expect(offerSchema.safeParse({ ...offer, phone: '', email: 'ime@primer.rs' }).success).toBe(
      true,
    );
  });

  it('may mention a phone number, but never a bank account', () => {
    const contact = { ...offer, phone: '060 123 4567' };
    expect(offerSchema.safeParse({ ...contact, message: 'Ili na 061 222 3333.' }).success).toBe(
      true,
    );
    expect(
      offerSchema.safeParse({ ...contact, message: 'Uplatite na 160-0000000012345-91.' }).success,
    ).toBe(false);
  });
});

describe('contributions', () => {
  it('need an idempotency key', () => {
    const contribution = { type: 'MATERIAL' as const, quantity: 2 };
    expect(confirmContributionSchema.safeParse(contribution).success).toBe(false);
    expect(
      confirmContributionSchema.safeParse({ ...contribution, idempotencyKey: ID }).success,
    ).toBe(true);
  });
});

describe('organizations', () => {
  const organization = {
    name: 'Stolarija Primer',
    businessActivity: 'Proizvodnja PVC stolarije',
    assistanceTypes: ['MATERIAL'] as const,
    contactPublic: false,
    recognitionConsent: false,
  };

  it('accept only web addresses as a website', () => {
    expect(organizationSchema.parse({ ...organization, website: 'primer.rs' }).website).toBe(
      'https://primer.rs',
    );
    for (const website of ['javascript:alert(1)', 'data:text/html,x', 'ftp://primer.rs']) {
      expect(messages(organizationSchema.safeParse({ ...organization, website })).website).toMatch(
        /adresu sajta/,
      );
    }
  });
});

describe('shareable filter links', () => {
  it('reads the example from the specification', () => {
    const query = projectListQuerySchema.parse({ category: 'pvc-stolarija', priority: 'urgent' });
    expect(query).toMatchObject({
      category: ['pvc-stolarija'],
      priority: ['URGENT'],
      sort: 'newest',
      page: 1,
      pageSize: 12,
    });
  });

  it('accepts several values and refuses unknown ones', () => {
    expect(projectListQuerySchema.parse({ type: 'material,transport' }).type).toEqual([
      'MATERIAL',
      'TRANSPORT',
    ]);
    expect(projectListQuerySchema.safeParse({ type: 'money' }).success).toBe(false);
    expect(projectListQuerySchema.safeParse({ pageSize: '5000' }).success).toBe(false);
  });
});

describe('moderation', () => {
  it('always gives the owner a reason', () => {
    expect(moderateProjectSchema.safeParse({ action: 'APPROVE' }).success).toBe(true);
    for (const action of ['REQUEST_CHANGES', 'REJECT', 'SUSPEND']) {
      expect(moderateProjectSchema.safeParse({ action }).success).toBe(false);
    }
  });
});
