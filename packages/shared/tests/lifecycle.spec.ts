import { describe, expect, it } from 'vitest';
import {
  ADMIN_TRANSITIONS,
  availableAdminActions,
  availableOwnerActions,
  isEditable,
  OWNER_TRANSITIONS,
  PROJECT_STATUSES,
  projectProgress,
  PUBLIC_PROJECT_STATUSES,
  quantityPercent,
  REFERENCE_CATEGORIES,
  slugify,
} from '../src/index.js';

describe('project lifecycle', () => {
  it('never lets an owner publish without review', () => {
    for (const [action, transition] of Object.entries(OWNER_TRANSITIONS)) {
      const makesPublic = (PUBLIC_PROJECT_STATUSES as readonly string[]).includes(transition.to);
      if (!makesPublic) continue;
      const fromNonPublic = transition.from.filter(
        (status) => !(PUBLIC_PROJECT_STATUSES as readonly string[]).includes(status),
      );
      expect(fromNonPublic, action).toEqual([]);
    }
  });

  it('shows a project hidden by its owner, but not one suspended by an administrator', () => {
    const hidden = availableOwnerActions({ status: 'UNPUBLISHED', suspended: false });
    expect(hidden).toContain('REPUBLISH');
    expect(hidden).not.toContain('SUBMIT');

    const suspended = availableOwnerActions({ status: 'UNPUBLISHED', suspended: true });
    expect(suspended).not.toContain('REPUBLISH');
    expect(suspended).toContain('SUBMIT');
  });

  it('lets administrators restore only what they suspended', () => {
    expect(availableAdminActions({ status: 'UNPUBLISHED', suspended: true })).toEqual(['RESTORE']);
    expect(availableAdminActions({ status: 'UNPUBLISHED', suspended: false })).toEqual([]);
  });

  it('freezes a project while it is being reviewed', () => {
    expect(isEditable('PENDING_REVIEW')).toBe(false);
    expect(availableOwnerActions({ status: 'PENDING_REVIEW', suspended: false })).toEqual([
      'WITHDRAW',
    ]);
  });

  it('mentions only existing statuses', () => {
    const known = new Set<string>([...PROJECT_STATUSES, 'PREVIOUS']);
    for (const transition of [
      ...Object.values(OWNER_TRANSITIONS),
      ...Object.values(ADMIN_TRANSITIONS),
    ]) {
      expect(known.has(transition.to)).toBe(true);
    }
  });
});

describe('progress', () => {
  it('counts needs instead of averaging them, and leaves out cancelled ones', () => {
    const progress = projectProgress([
      { type: 'MATERIAL', status: 'FULFILLED' },
      { type: 'MATERIAL', status: 'PARTIALLY_FULFILLED' },
      { type: 'MATERIAL', status: 'OPEN' },
      { type: 'MATERIAL', status: 'CANCELLED' },
      { type: 'SERVICE', status: 'OPEN' },
    ]);
    expect(progress.materials).toEqual({ fulfilled: 1, partial: 1, total: 3 });
    expect(progress.services).toEqual({ fulfilled: 0, partial: 0, total: 1 });
  });

  it('never rounds up to "done"', () => {
    expect(quantityPercent(849, 850)).toBe(99);
    expect(quantityPercent(850, 850)).toBe(100);
    expect(quantityPercent(0, 4)).toBe(0);
    expect(quantityPercent(1, 0)).toBe(0);
  });
});

describe('reference categories', () => {
  it('have unique, well-formed slugs', () => {
    const slugs = REFERENCE_CATEGORIES.map((category) => category.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slugify(slug)).toBe(slug);
  });

  it('cover every category in the specification', () => {
    const count = (type: string): number =>
      REFERENCE_CATEGORIES.filter((category) => category.type === type).length;
    expect(count('MATERIAL')).toBe(23);
    expect(count('SERVICE')).toBe(21);
  });

  it('warn about hazardous work', () => {
    for (const slug of ['elektricarski-radovi', 'krovopokrivacki-radovi', 'tesarski-radovi']) {
      expect(
        REFERENCE_CATEGORIES.find((category) => category.slug === slug)?.safetyNote,
      ).toBeTruthy();
    }
  });
});
