import { NOTIFICATION_TYPES, type NotificationType } from '@obnovimo/shared';
import { describe, expect, it } from 'vitest';
import {
  type NotificationPayloads,
  renderNotification,
} from '../../src/notifications/templates.js';

const TOKEN = 'T'.repeat(43);
const CONTEXT = { brand: 'Obnovimo Barič', siteUrl: 'https://example.org', token: TOKEN };
const EVIL = '<img src=x onerror=alert(1)> "citat" & \'apostrof\'';

const project = { title: EVIL, projectId: 'p1', slug: 'kuca-abc12' };
const offer = { projectTitle: EVIL, slug: 'kuca-abc12', requirementTitle: EVIL };
const PAYLOADS: { [Type in NotificationType]: NotificationPayloads[Type] } = {
  ACCOUNT_VERIFICATION: {},
  PASSWORD_RESET: {},
  PASSWORD_CHANGED: {},
  PROJECT_APPROVED: project,
  PROJECT_CHANGES_REQUESTED: { ...project, reason: EVIL },
  PROJECT_REJECTED: { ...project, reason: EVIL },
  PROJECT_SUSPENDED: { ...project, reason: EVIL },
  PROJECT_MODERATED: { ...project, action: 'Sakrivena je fotografija', reason: EVIL },
  OFFER_RECEIVED: {
    projectId: 'p1',
    requirementTitle: EVIL,
    donorName: EVIL,
    donorContact: '060 000 001',
    quantity: '2 komada',
    description: `${EVIL}\nu dva reda`,
    availability: EVIL,
  },
  OFFER_CONFIRMATION: { ...offer, offerId: 'o1' },
  OFFER_ACCEPTED: { ...offer, familyName: EVIL, scheduledFor: 'subota' },
  OFFER_DECLINED: { ...offer, reason: EVIL },
  OFFER_CANCELLED: { projectId: 'p1', requirementTitle: EVIL, donorName: EVIL },
  OFFER_NOT_NEEDED: { projectTitle: EVIL, requirementTitle: EVIL },
  ACCOUNT_DELETION_REQUESTED: { deletionDate: '2026-12-26T10:00:00.000Z' },
  ACCOUNT_DELETED: {},
  OFFERS_RECEIVED: {
    projectId: 'p1',
    donorName: EVIL,
    donorContact: '060 000 001',
    needs: [EVIL, 'Crep (120 komada)'],
    description: EVIL,
    availability: EVIL,
  },
  OFFERS_SENT: { needs: [EVIL, 'Crep (120 komada)'], projectCount: 2 },
  OFFERS_WAITING: {
    projectId: 'p1',
    projectTitle: EVIL,
    offers: [
      { donorName: EVIL, requirementTitle: EVIL, createdAt: '2026-12-20T10:00:00.000Z' },
      { donorName: 'Ana', requirementTitle: 'Crep', createdAt: '2026-12-21T10:00:00.000Z' },
    ],
  },
  HELP_CHECK: { projectId: 'p1', projectTitle: EVIL, needs: [EVIL], needCount: 4 },
  DRAFT_REMINDER: { projectId: 'p1', contactEmail: 'kontakt@example.org' },
};

describe('e-mail messages', () => {
  it.each(NOTIFICATION_TYPES)('%s is complete and safe', (type) => {
    const { subject, text, html } = renderNotification(type, PAYLOADS[type] as never, CONTEXT);
    expect(subject).toMatch(/ \| Obnovimo Barič$/);
    expect(subject).not.toMatch(/[\r\n]/);
    for (const part of [subject, text, html]) expect(part).not.toMatch(/undefined|null|\[object/);

    // What people type is shown as text, never interpreted.
    expect(html).not.toContain('<img');
    expect(html).not.toContain('onerror=alert(1)>');
    // Nothing is loaded from anywhere, so opening a message can't be tracked.
    expect(html).not.toMatch(/<img|<link|url\(|<script/);
    expect(html).toContain('lang="sr-Latn"');

    // Tokens stay out of server logs: they are only ever in the part after "#".
    for (const part of [text, html]) {
      const total = part.split(TOKEN).length;
      expect(part.split(`#${TOKEN}`).length).toBe(total);
    }
  });

  it('say the day on which an account will be deleted', () => {
    const { text } = renderNotification(
      'ACCOUNT_DELETION_REQUESTED',
      PAYLOADS.ACCOUNT_DELETION_REQUESTED,
      CONTEXT,
    );
    expect(text).toContain('biće trajno obrisani 26. decembra 2026.');
  });

  it('warn the family about money, in every message about a new offer', () => {
    const { text } = renderNotification('OFFER_RECEIVED', PAYLOADS.OFFER_RECEIVED, CONTEXT);
    expect(text).toContain('Nikome ne šaljite novac');
    expect(text).toContain('> u dva reda');
    const many = renderNotification('OFFERS_RECEIVED', PAYLOADS.OFFERS_RECEIVED, CONTEXT);
    expect(many.text).toContain('Nikome ne šaljite novac');
    expect(many.text).toContain('- Crep (120 komada)');
  });

  it('can be switched off, if they are sent again and again', () => {
    for (const type of ['OFFERS_WAITING', 'HELP_CHECK'] as const) {
      const { text } = renderNotification(type, PAYLOADS[type] as never, CONTEXT);
      expect(text).toContain('https://example.org/nalog/podesavanja#podsetnici');
    }
  });

  it('count in proper Serbian', () => {
    const waiting = renderNotification('OFFERS_WAITING', PAYLOADS.OFFERS_WAITING, CONTEXT);
    expect(waiting.subject).toBe('Vaš odgovor čekaju 2 ponude | Obnovimo Barič');
    const check = renderNotification('HELP_CHECK', PAYLOADS.HELP_CHECK, CONTEXT);
    expect(check.text).toContain('- i još 3 stavke');
  });

  it('never let a draft be mistaken for the official report', () => {
    const { text } = renderNotification('DRAFT_REMINDER', PAYLOADS.DRAFT_REMINDER, CONTEXT);
    expect(text).toContain('nije zvanična prijava');
    expect(text).toContain('kontakt@example.org');
    const without = renderNotification(
      'DRAFT_REMINDER',
      { projectId: 'p1', contactEmail: null },
      CONTEXT,
    );
    expect(without.text).not.toContain('pozvaćemo');
  });
});
