import {
  formatDate,
  type NotificationType,
  pluralForm,
  pluralize,
  PLURALS,
} from '@obnovimo/shared';
import type { MailMessage } from './mail-transport.js';

/** What each message needs. Stored with the notification until it has been sent, then erased. */
export interface NotificationPayloads {
  ACCOUNT_VERIFICATION: Record<string, never>;
  PASSWORD_RESET: Record<string, never>;
  PASSWORD_CHANGED: Record<string, never>;
  PROJECT_APPROVED: { title: string; slug: string };
  PROJECT_CHANGES_REQUESTED: { title: string; projectId: string; reason: string };
  PROJECT_REJECTED: { title: string; projectId: string; reason: string };
  PROJECT_SUSPENDED: { title: string; projectId: string; reason: string };
  PROJECT_MODERATED: { title: string; projectId: string; action: string; reason: string };
  OFFER_RECEIVED: {
    projectId: string;
    requirementTitle: string;
    donorName: string;
    donorContact: string;
    quantity: string | null;
    description: string;
    availability: string | null;
  };
  OFFER_CONFIRMATION: {
    offerId: string;
    projectTitle: string;
    slug: string;
    requirementTitle: string;
  };
  OFFER_ACCEPTED: {
    projectTitle: string;
    slug: string;
    requirementTitle: string;
    familyName: string;
    scheduledFor: string | null;
  };
  OFFER_DECLINED: {
    projectTitle: string;
    slug: string;
    requirementTitle: string;
    reason: string | null;
  };
  OFFER_CANCELLED: { projectId: string; requirementTitle: string; donorName: string };
  OFFER_NOT_NEEDED: { projectTitle: string; requirementTitle: string };
  ACCOUNT_DELETION_REQUESTED: { deletionDate: string };
  ACCOUNT_DELETED: Record<string, never>;
  OFFERS_RECEIVED: {
    projectId: string;
    donorName: string;
    donorContact: string;
    /** "Crep (120 komada)" */
    needs: string[];
    description: string;
    availability: string | null;
  };
  OFFERS_SENT: { needs: string[]; projectCount: number };
  OFFERS_WAITING: {
    projectId: string;
    projectTitle: string;
    offers: { donorName: string; requirementTitle: string; createdAt: string }[];
  };
  HELP_CHECK: { projectId: string; projectTitle: string; needs: string[]; needCount: number };
  DRAFT_REMINDER: { projectId: string; contactEmail: string | null };
}

export interface TemplateContext {
  brand: string;
  siteUrl: string;
  /** Single-use token, created at the moment of sending. Only some messages have one. */
  token?: string;
}

interface Content {
  subject: string;
  paragraphs: string[];
  /** Several things in one message, one below the other. */
  list?: string[];
  /** Quoted text written by a person, shown apart from our own words. */
  quote?: string;
  action?: { label: string; url: string };
  closing?: string[];
}

type Templates = {
  [Type in NotificationType]: (
    payload: NotificationPayloads[Type],
    context: TemplateContext,
  ) => Content;
};

/*
 * Tokens go after "#". Browsers don't send that part to the server, so a token never ends up in an
 * access log or in a Referer header.
 */
const TEMPLATES: Templates = {
  ACCOUNT_VERIFICATION: (_payload, { siteUrl, token, brand }) => ({
    subject: 'Potvrdite adresu e-pošte',
    paragraphs: [
      `Otvorili ste nalog na platformi ${brand}. Potvrdite da je ova adresa Vaša, da bismo mogli da Vam šaljemo važna obaveštenja.`,
    ],
    action: { label: 'Potvrdi adresu', url: `${siteUrl}/potvrda-adrese#${token}` },
    closing: ['Link važi 3 dana. Ako niste otvorili nalog, slobodno zanemarite ovu poruku.'],
  }),

  PASSWORD_RESET: (_payload, { siteUrl, token }) => ({
    subject: 'Nova lozinka',
    paragraphs: ['Zatražena je nova lozinka za Vaš nalog.'],
    action: { label: 'Postavi novu lozinku', url: `${siteUrl}/nova-lozinka#${token}` },
    closing: [
      'Link važi jedan sat i može da se iskoristi samo jednom.',
      'Ako niste tražili novu lozinku, ne morate ništa da uradite. Stara lozinka i dalje važi.',
    ],
  }),

  PASSWORD_CHANGED: (_payload, { siteUrl }) => ({
    subject: 'Lozinka je promenjena',
    paragraphs: [
      'Lozinka za Vaš nalog je upravo promenjena, a svi ostali uređaji su odjavljeni.',
      'Ako to niste uradili Vi, odmah postavite novu lozinku.',
    ],
    action: { label: 'Postavi novu lozinku', url: `${siteUrl}/zaboravljena-lozinka` },
  }),

  PROJECT_APPROVED: ({ title, slug }, { siteUrl }) => ({
    subject: 'Vaš projekat je objavljen',
    paragraphs: [
      `Projekat „${title}” je pregledan i od sada je javno vidljiv.`,
      'Ljudi koji žele da pomognu sada mogu da vide šta Vam je potrebno. Kada pomoć stigne, potvrdite prijem na svom nalogu, da bi drugi znali šta još nedostaje.',
    ],
    action: { label: 'Pogledaj projekat', url: `${siteUrl}/projekti/${slug}` },
    closing: ['Link možete da podelite sa prijateljima, rodbinom i na društvenim mrežama.'],
  }),

  PROJECT_CHANGES_REQUESTED: ({ title, projectId, reason }, { siteUrl }) => ({
    subject: 'Potrebna je mala izmena pre objavljivanja',
    paragraphs: [
      `Pregledali smo projekat „${title}”. Pre objavljivanja potrebno je da nešto ispravite:`,
    ],
    quote: reason,
    action: { label: 'Ispravi projekat', url: `${siteUrl}/nalog/projekti/${projectId}` },
    closing: ['Kada završite, ponovo ga pošaljite na pregled.'],
  }),

  PROJECT_REJECTED: ({ title, projectId, reason }, { siteUrl }) => ({
    subject: 'Projekat nije prihvaćen',
    paragraphs: [`Projekat „${title}” nije prihvaćen za objavljivanje. Razlog:`],
    quote: reason,
    action: { label: 'Otvori projekat', url: `${siteUrl}/nalog/projekti/${projectId}` },
  }),

  PROJECT_SUSPENDED: ({ title, projectId, reason }, { siteUrl }) => ({
    subject: 'Projekat je privremeno uklonjen sa sajta',
    paragraphs: [`Projekat „${title}” trenutno nije javno vidljiv. Razlog:`],
    quote: reason,
    action: { label: 'Otvori projekat', url: `${siteUrl}/nalog/projekti/${projectId}` },
    closing: ['Posle ispravke možete ponovo da ga pošaljete na pregled.'],
  }),

  PROJECT_MODERATED: ({ title, projectId, action, reason }, { siteUrl }) => ({
    subject: 'Izmena na Vašem projektu',
    paragraphs: [`Administrator je pregledao projekat „${title}”. ${action}. Razlog:`],
    quote: reason,
    action: { label: 'Otvori projekat', url: `${siteUrl}/nalog/projekti/${projectId}` },
    closing: ['Ne morate ponovo da šaljete projekat na pregled.'],
  }),

  OFFER_RECEIVED: (payload, { siteUrl }) => ({
    subject: `Nova ponuda pomoći: ${payload.requirementTitle}`,
    paragraphs: [
      `${payload.donorName} želi da pomogne oko potrebe „${payload.requirementTitle}”${
        payload.quantity ? ` (${payload.quantity})` : ''
      }.`,
      `Kontakt: ${payload.donorContact}`,
      ...(payload.availability ? [`Kada može: ${payload.availability}`] : []),
    ],
    quote: payload.description,
    action: {
      label: 'Pogledaj ponudu',
      url: `${siteUrl}/nalog/projekti/${payload.projectId}/ponude`,
    },
    closing: [
      'Dogovorite se direktno. Nikome ne šaljite novac i ne dajite podatke sa platne kartice.',
    ],
  }),

  OFFER_CONFIRMATION: ({ requirementTitle, projectTitle, slug }, { siteUrl, token }) => ({
    subject: 'Vaša ponuda je prosleđena porodici',
    paragraphs: [
      `Hvala Vam. Porodici smo prosledili Vašu ponudu za „${requirementTitle}” u projektu „${projectTitle}”. Javiće Vam se direktno.`,
    ],
    action: { label: 'Pogledaj projekat', url: `${siteUrl}/projekti/${slug}` },
    closing: [
      `Ako se predomislite, ponudu možete da otkažete ovde: ${siteUrl}/otkazi-ponudu#${token}`,
    ],
  }),

  OFFER_ACCEPTED: (payload, { siteUrl }) => ({
    subject: 'Porodica je prihvatila Vašu ponudu',
    paragraphs: [
      `${payload.familyName} prihvata Vašu ponudu za „${payload.requirementTitle}” u projektu „${payload.projectTitle}”.`,
      ...(payload.scheduledFor ? [`Dogovoreni termin: ${payload.scheduledFor}`] : []),
    ],
    action: { label: 'Pogledaj projekat', url: `${siteUrl}/projekti/${payload.slug}` },
    closing: [
      'Pre dolaska proverite sa porodicom da li je pristup objektu dozvoljen i bezbedan.',
      'Hvala Vam što pomažete.',
    ],
  }),

  OFFER_DECLINED: (payload, { siteUrl }) => ({
    subject: 'Odgovor na Vašu ponudu',
    paragraphs: [
      `Porodica trenutno ne može da prihvati Vašu ponudu za „${payload.requirementTitle}” u projektu „${payload.projectTitle}”. Hvala Vam na želji da pomognete.`,
    ],
    ...(payload.reason ? { quote: payload.reason } : {}),
    action: { label: 'Pogledaj druge projekte', url: `${siteUrl}/projekti` },
  }),

  OFFER_CANCELLED: ({ projectId, requirementTitle, donorName }, { siteUrl }) => ({
    subject: `Otkazana je ponuda: ${requirementTitle}`,
    paragraphs: [
      `${donorName} ipak ne može da pomogne oko potrebe „${requirementTitle}”. Ta potreba je i dalje javno vidljiva, pa može da se javi neko drugi.`,
    ],
    action: { label: 'Pogledaj ponude', url: `${siteUrl}/nalog/projekti/${projectId}/ponude` },
  }),

  OFFER_NOT_NEEDED: ({ projectTitle, requirementTitle }, { siteUrl }) => ({
    subject: `Pomoć više nije potrebna: ${requirementTitle}`,
    paragraphs: [
      `Potreba „${requirementTitle}” u projektu „${projectTitle}” više nije otvorena, pa je zatvorena i Vaša ponuda.`,
      'Ako ste već dogovorili isporuku ili dolazak, javite se porodici pre nego što krenete.',
    ],
    action: { label: 'Pogledaj druge projekte', url: `${siteUrl}/projekti` },
    closing: ['Hvala Vam na spremnosti da pomognete.'],
  }),

  ACCOUNT_DELETION_REQUESTED: ({ deletionDate }, { siteUrl }) => ({
    subject: 'Zatraženo je brisanje naloga',
    paragraphs: [
      'Vaši projekti i kontakt više nisu javno vidljivi.',
      `Nalog i svi lični podaci biće trajno obrisani ${formatDate(deletionDate)}`,
    ],
    action: { label: 'Predomislili ste se?', url: `${siteUrl}/nalog/podesavanja` },
    closing: ['Ako ste se predomislili, prijavite se pre tog dana i otkažite brisanje.'],
  }),

  ACCOUNT_DELETED: (_payload, { brand }) => ({
    subject: 'Nalog je obrisan',
    paragraphs: [
      `Vaš nalog na platformi ${brand} i lični podaci su obrisani. Ovo je poslednja poruka koju Vam šaljemo.`,
    ],
  }),

  OFFERS_RECEIVED: (payload, { siteUrl }) => ({
    subject: `Nova ponuda pomoći za ${pluralize(payload.needs.length, STAVKU)}`,
    paragraphs: [
      `${payload.donorName} želi da pomogne oko više stvari sa Vašeg spiska.`,
      `Kontakt: ${payload.donorContact}`,
      ...(payload.availability ? [`Kada može: ${payload.availability}`] : []),
    ],
    list: payload.needs,
    quote: payload.description,
    action: {
      label: 'Pogledaj ponude',
      url: `${siteUrl}/nalog/projekti/${payload.projectId}/ponude`,
    },
    closing: [
      'Dogovorite se direktno. Nikome ne šaljite novac i ne dajte podatke sa platne kartice.',
    ],
  }),

  OFFERS_SENT: ({ needs, projectCount }, { siteUrl }) => ({
    subject: 'Vaša ponuda je prosleđena porodicama',
    paragraphs: [
      `Hvala Vam. Ponudu smo prosledili za ${pluralize(projectCount, KUCU)}. Porodice će Vam se javiti direktno.`,
      'Ponudili ste:',
    ],
    list: needs,
    action: { label: 'Pogledaj svoje ponude', url: `${siteUrl}/nalog/ponude` },
    closing: ['Ako se predomislite, svaku ponudu možete da otkažete na svom nalogu.'],
  }),

  OFFERS_WAITING: ({ projectId, projectTitle, offers }, { siteUrl }) => ({
    subject:
      offers.length === 1
        ? 'Ponuda pomoći čeka Vaš odgovor'
        : `Vaš odgovor ${pluralForm(offers.length, ['čeka', 'čekaju', 'čeka'])} ${pluralize(offers.length, PLURALS.offer)}`,
    paragraphs: [
      `Za projekat „${projectTitle}” javili su se ljudi koji žele da pomognu, a još nisu dobili odgovor:`,
    ],
    list: offers.map(
      ({ donorName, requirementTitle, createdAt }) =>
        `${donorName}, za „${requirementTitle}”, ${formatDate(createdAt)}`,
    ),
    action: {
      label: 'Odgovori na ponude',
      url: `${siteUrl}/nalog/projekti/${projectId}/ponude`,
    },
    closing: [
      'Ako Vam ponuda ne odgovara ili ste to već rešili, izaberite „Ne prihvatam”. I takav odgovor mnogo znači, jer tada mogu da pomognu nekom drugom.',
      stopReminders(siteUrl),
    ],
  }),

  HELP_CHECK: ({ projectId, projectTitle, needs, needCount }, { siteUrl }) => ({
    subject: 'Da li je nešto stiglo?',
    paragraphs: [`U projektu „${projectTitle}” na sajtu piše da Vam je još potrebno:`],
    list: [
      ...needs,
      ...(needCount > needs.length
        ? [`i još ${pluralize(needCount - needs.length, PLURALS.material)}`]
        : []),
    ],
    action: { label: 'Označi šta je stiglo', url: `${siteUrl}/nalog/projekti/${projectId}/stiglo` },
    closing: [
      'Ako je nešto stiglo ili ste se sa nekim dogovorili, označite to. Tako dva čoveka neće doneti isto, a drugi će videti šta još nedostaje.',
      'Ako ništa nije stiglo, ne morate ništa da radite. Projekat ostaje na sajtu.',
      stopReminders(siteUrl),
    ],
  }),

  DRAFT_REMINDER: ({ projectId, contactEmail }, { siteUrl }) => ({
    subject: 'Vaša prijava štete još nije poslata',
    paragraphs: [
      'Započeli ste prijavu na našem sajtu, ali je još niste poslali. Dok je ne pošaljete, niko ne može da vidi šta Vam je potrebno.',
      'Sve što ste upisali je sačuvano. Možete da nastavite tamo gde ste stali.',
    ],
    action: { label: 'Nastavi prijavu', url: `${siteUrl}/prijavi-stetu/${projectId}` },
    closing: [
      ...(contactEmail
        ? [
            `Treba Vam pomoć oko prijave? Pošaljite svoj broj telefona na ${contactEmail} i pozvaćemo Vas. Umesto Vas prijavu može da popuni i neko iz porodice ili komšija.`,
          ]
        : ['Umesto Vas prijavu može da popuni i neko iz porodice ili komšija.']),
      `Ovo nije zvanična prijava štete opštini. Ona se podnosi posebno: ${siteUrl}/prijava-opstini`,
      'Ako Vam pomoć više nije potrebna, slobodno zanemarite ovu poruku. Nećemo Vas ponovo podsećati na ovu prijavu.',
    ],
  }),
};

const STAVKU = ['stavku', 'stavke', 'stavki'] as const;
const KUCU = ['kuću', 'kuće', 'kuća'] as const;

function stopReminders(siteUrl: string): string {
  return `Ne želite ovakve podsetnike? Isključite ih ovde: ${siteUrl}/nalog/podesavanja#podsetnici`;
}

export function renderNotification<Type extends NotificationType>(
  type: Type,
  payload: NotificationPayloads[Type],
  context: TemplateContext,
): Omit<MailMessage, 'to'> {
  const content = TEMPLATES[type](payload, context);
  return {
    subject: `${content.subject} | ${context.brand}`,
    text: renderText(content, context),
    html: renderHtml(content, context),
  };
}

function renderText(content: Content, { brand, siteUrl }: TemplateContext): string {
  return [
    'Poštovani,',
    ...content.paragraphs,
    ...(content.list ? [content.list.map((item) => `- ${item}`).join('\n')] : []),
    ...(content.quote ? [content.quote.replace(/^/gm, '> ')] : []),
    ...(content.action ? [`${content.action.label}:\n${content.action.url}`] : []),
    ...(content.closing ?? []),
    `${brand}\n${siteUrl}`,
  ].join('\n\n');
}

function renderHtml(content: Content, { brand, siteUrl }: TemplateContext): string {
  const paragraph = (text: string) => `<p style="margin:0 0 16px">${linkify(escapeHtml(text))}</p>`;

  return `<!doctype html>
<html lang="sr-Latn">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(content.subject)}</title></head>
<body style="margin:0;background:#F6F4EE;color:#26322A;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.55">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 24px;font-weight:bold;color:#38583E">${escapeHtml(brand)}</p>
<div style="background:#FFFFFF;border:1px solid #D9D6CA;border-radius:6px;padding:28px 24px">
<h1 style="margin:0 0 20px;font-size:22px;line-height:1.3">${escapeHtml(content.subject)}</h1>
<p style="margin:0 0 16px">Poštovani,</p>
${content.paragraphs.map(paragraph).join('\n')}
${content.list ? `<ul style="margin:0 0 16px;padding:0 0 0 22px">${content.list.map((item) => `<li style="margin:0 0 6px">${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
${content.quote ? `<blockquote style="margin:0 0 16px;padding:4px 0 4px 16px;border-left:3px solid #38583E;white-space:pre-line">${escapeHtml(content.quote)}</blockquote>` : ''}
${
  content.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(content.action.url)}" style="display:inline-block;background:#38583E;color:#FFFFFF;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:4px">${escapeHtml(content.action.label)}</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#55625A">Ako dugme ne radi, kopirajte ovaj link:<br><span style="word-break:break-all">${escapeHtml(content.action.url)}</span></p>`
    : ''
}
${(content.closing ?? []).map(paragraph).join('\n')}
</div>
<p style="margin:20px 0 0;font-size:14px;color:#55625A">Platforma je besplatna i ne prikuplja novac. <a href="${escapeHtml(siteUrl)}" style="color:#38583E">${escapeHtml(siteUrl.replace(/^https?:\/\//, ''))}</a></p>
</div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Runs after escaping, so it can only ever wrap our own plain URLs. */
function linkify(escaped: string): string {
  return escaped.replace(
    /https?:\/\/[^\s<]+/g,
    (url) => `<a href="${url}" style="color:#38583E;word-break:break-all">${url}</a>`,
  );
}
