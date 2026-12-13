import type {
  AccountType,
  ConsentType,
  ContactMethod,
  DamageType,
  HelpGroup,
  ImageKind,
  MaterialCondition,
  ModerationAction,
  ModerationStatus,
  OfferStatus,
  OrganizationStatus,
  Priority,
  ProjectStatus,
  ProjectUpdateType,
  ProviderKind,
  ReportReason,
  ReportStatus,
  RequirementStatus,
  RequirementType,
  SafetyAssessmentStatus,
  UrgencyCriterion,
  UrgencyStatus,
  UserRole,
  UserStatus,
  VisitDevice,
  VisitSource,
} from './enums.js';
import type { PluralForms } from './text.js';

/** What the owner and administrators see. */
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  DRAFT: 'U pripremi',
  PENDING_REVIEW: 'Čeka pregled',
  CHANGES_REQUESTED: 'Potrebne su izmene',
  PUBLISHED: 'Objavljen',
  IN_PROGRESS: 'Obnova u toku',
  COMPLETED: 'Obnova završena',
  UNPUBLISHED: 'Sakriven',
  REJECTED: 'Odbijen',
  ARCHIVED: 'Arhiviran',
};

/** What visitors see. "Published" means nothing to them; "needs help" does. */
export const PUBLIC_PROJECT_STATUS_LABELS: Record<
  'PUBLISHED' | 'IN_PROGRESS' | 'COMPLETED',
  string
> = {
  PUBLISHED: 'Potrebna pomoć',
  IN_PROGRESS: 'Obnova u toku',
  COMPLETED: 'Obnova završena',
};

export const PROJECT_STATUS_HINTS: Record<ProjectStatus, string> = {
  DRAFT: 'Projekat još nije poslat na pregled i niko osim Vas ne može da ga vidi.',
  PENDING_REVIEW: 'Projekat je poslat. Pregledaćemo ga pre objavljivanja i javiti Vam se e-poštom.',
  CHANGES_REQUESTED: 'Pre objavljivanja treba nešto da se ispravi. Razlog je naveden ispod.',
  PUBLISHED: 'Projekat je javno vidljiv i ljudi mogu da Vam se jave.',
  IN_PROGRESS: 'Projekat je javno vidljiv, a radovi su počeli.',
  COMPLETED: 'Obnova je završena. Hvala svima koji su pomogli.',
  UNPUBLISHED: 'Projekat trenutno nije javno vidljiv.',
  REJECTED: 'Projekat nije prihvaćen. Razlog je naveden ispod.',
  ARCHIVED: 'Projekat je arhiviran i više nije javno vidljiv.',
};

export const MODERATION_STATUS_LABELS: Record<ModerationStatus, string> = {
  NOT_SUBMITTED: 'Nije poslat na pregled',
  PENDING: 'Čeka pregled',
  APPROVED: 'Pregledan',
  CHANGES_REQUESTED: 'Tražene izmene',
  REJECTED: 'Odbijen',
  SUSPENDED: 'Obustavljen',
};

export const REQUIREMENT_TYPE_LABELS: Record<RequirementType, string> = {
  MATERIAL: 'Materijal',
  SERVICE: 'Usluga',
};

export const REQUIREMENT_STATUS_LABELS: Record<RequirementStatus, string> = {
  OPEN: 'Potrebno',
  PARTIALLY_FULFILLED: 'Delimično obezbeđeno',
  FULFILLED: 'Obezbeđeno',
  CANCELLED: 'Više nije potrebno',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: 'Može da sačeka',
  NORMAL: 'Uobičajeno',
  HIGH: 'Važno',
  URGENT: 'Hitno',
};

export const URGENCY_CRITERION_LABELS: Record<UrgencyCriterion, string> = {
  EXPOSED_TO_WEATHER: 'Dom nije zaštićen od kiše, vetra ili hladnoće',
  CANNOT_BE_SECURED: 'Dom ne može da se zatvori ili zaključa',
  NO_HEATING_POWER_OR_WATER: 'Nema grejanja, struje ili vode',
  FAMILY_DISPLACED: 'Porodica ne može da boravi u svom domu',
};

export const URGENCY_STATUS_LABELS: Record<UrgencyStatus, string> = {
  NOT_REQUESTED: 'Nije označeno kao hitno',
  REQUESTED: 'Oznaka „hitno” čeka potvrdu',
  APPROVED: 'Oznaka „hitno” je potvrđena',
  DECLINED: 'Oznaka „hitno” nije potvrđena',
};

export const HELP_GROUP_LABELS: Record<HelpGroup, string> = {
  MATERIAL: 'Građevinski materijal',
  CRAFT: 'Majstorske usluge',
  TRANSPORT: 'Prevoz',
  MACHINERY: 'Mehanizacija',
  EXPERT: 'Stručna pomoć',
  VOLUNTEER: 'Volonterska pomoć',
};

export const DAMAGE_TYPE_LABELS: Record<DamageType, string> = {
  EXPLOSION: 'Eksplozija',
  FIRE: 'Požar',
  FLOOD: 'Poplava',
  STORM: 'Olujno nevreme',
  EARTHQUAKE: 'Zemljotres',
  LANDSLIDE: 'Klizište',
  INDUSTRIAL_ACCIDENT: 'Industrijska nesreća',
  OTHER: 'Drugo',
};

export const SAFETY_ASSESSMENT_LABELS: Record<SafetyAssessmentStatus, string> = {
  REQUIRED: 'Da, potrebna je stručna procena',
  UNSURE: 'Ne znamo da li je potrebna',
  REPORTED_DONE: 'Stručna procena je već obavljena',
  REPORTED_NOT_NEEDED: 'Nije potrebna, šteta nije na konstrukciji',
};

export const MATERIAL_CONDITION_LABELS: Record<MaterialCondition, string> = {
  NEW_ONLY: 'Samo nov materijal',
  NEW_OR_REUSABLE: 'Nov ili ispravan polovan materijal',
};

export const CONTACT_METHOD_LABELS: Record<ContactMethod, string> = {
  PHONE_CALL: 'Telefonski poziv',
  SMS: 'SMS poruka',
  VIBER: 'Viber',
  WHATSAPP: 'WhatsApp',
};

export const IMAGE_KIND_LABELS: Record<ImageKind, string> = {
  BEFORE: 'Šteta',
  PROGRESS: 'Radovi u toku',
  AFTER: 'Posle obnove',
};

export const PROJECT_UPDATE_TYPE_LABELS: Record<ProjectUpdateType, string> = {
  PROJECT_PUBLISHED: 'Projekat je objavljen',
  REQUIREMENT_ADDED: 'Dodata je nova potreba',
  MATERIAL_RECEIVED: 'Stigao je materijal',
  SERVICE_COMPLETED: 'Obavljeni su radovi',
  FAMILY_UPDATE: 'Novosti od porodice',
  PHOTOS_ADDED: 'Dodate su fotografije',
  WORK_STARTED: 'Obnova je počela',
  PROJECT_COMPLETED: 'Obnova je završena',
};

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  SUBMITTED: 'Poslata',
  ACCEPTED: 'Prihvaćena',
  DECLINED: 'Nije prihvaćena',
  CANCELLED: 'Otkazana',
  SCHEDULED: 'Dogovoren termin',
  FULFILLED: 'Ispunjena',
};

export const ORGANIZATION_STATUS_LABELS: Record<OrganizationStatus, string> = {
  PENDING_REVIEW: 'Čeka pregled',
  PUBLISHED: 'Objavljena',
  HIDDEN: 'Sakrivena',
};

export const PROVIDER_KIND_LABELS: Record<ProviderKind, string> = {
  PERSON: 'Privatno lice',
  COMPANY: 'Firma',
};

export const VISIT_DEVICE_LABELS: Record<VisitDevice, string> = {
  MOBILE: 'Mobilni telefon',
  TABLET: 'Tablet',
  DESKTOP: 'Računar',
};

export const VISIT_SOURCE_LABELS: Record<VisitSource, string> = {
  DIRECT: 'Direktno ili nepoznato',
  GOOGLE: 'Google pretraga',
  OTHER_SEARCH: 'Druga pretraga',
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
  VIBER: 'Viber',
  WHATSAPP: 'WhatsApp',
  X: 'X (Twitter)',
  YOUTUBE: 'YouTube',
  OTHER: 'Drugi sajt',
};

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  MONEY_REQUEST: 'Traži se novac ili uplata na račun',
  FALSE_INFORMATION: 'Podaci deluju netačno ili izmišljeno',
  PRIVACY: 'Objavljeni su lični podaci ili fotografija bez dozvole',
  INAPPROPRIATE_CONTENT: 'Neprimeren ili uvredljiv sadržaj',
  SAFETY: 'Poziv na rad koji može biti opasan',
  OTHER: 'Nešto drugo',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  OPEN: 'Nova',
  IN_REVIEW: 'U obradi',
  RESOLVED: 'Rešena',
  DISMISSED: 'Neosnovana',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  FAMILY: 'Porodica',
  DONOR: 'Donator ili volonter',
  ORGANIZATION: 'Kompanija ili organizacija',
  PROVIDER: 'Pružalac pomoći',
  ADMIN: 'Administrator',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  FAMILY: 'Potrebna mi je pomoć',
  DONOR: 'Želim da pomognem',
  PROVIDER: 'Nudim materijal, rad ili prevoz',
  ORGANIZATION: 'Prijavljujem kompaniju ili organizaciju',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Aktivan',
  SUSPENDED: 'Obustavljen',
  DELETION_REQUESTED: 'Zatraženo brisanje',
};

export const MODERATION_ACTION_LABELS: Record<ModerationAction, string> = {
  APPROVED: 'Projekat je odobren',
  CHANGES_REQUESTED: 'Zatražene su izmene',
  REJECTED: 'Projekat je odbijen',
  SUSPENDED: 'Projekat je obustavljen',
  RESTORED: 'Projekat je ponovo objavljen',
  REVIEWED_AFTER_CHANGE: 'Izmene su pregledane',
  CONTENT_REDACTED: 'Uklonjeni su osetljivi podaci iz teksta',
  CONTACT_REMOVED: 'Uklonjen je javni kontakt',
  IMAGE_HIDDEN: 'Fotografija je sakrivena',
  IMAGE_RESTORED: 'Fotografija je ponovo vidljiva',
  UPDATE_HIDDEN: 'Objava je sakrivena',
  UPDATE_RESTORED: 'Objava je ponovo vidljiva',
  URGENCY_APPROVED: 'Oznaka „hitno” je potvrđena',
  URGENCY_DECLINED: 'Oznaka „hitno” nije potvrđena',
  DAMAGE_VERIFIED: 'Zabeležena je nezavisna provera štete',
  DAMAGE_VERIFICATION_REMOVED: 'Uklonjena je beleška o proveri štete',
};

/** Everything that the audit log can contain. Decisions about projects carry a prefix there. */
export const AUDIT_ACTION_LABELS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(MODERATION_ACTION_LABELS).map(([action, label]) => [`PROJECT_${action}`, label]),
  ),
  USER_SUSPENDED: 'Nalog je suspendovan',
  USER_REACTIVATED: 'Nalog je ponovo aktivan',
  ORGANIZATION_PUBLISHED: 'Profil organizacije je objavljen',
  ORGANIZATION_HIDDEN: 'Profil organizacije je sakriven',
  PROVIDER_PUBLISHED: 'Ponuda pomoći je objavljena',
  PROVIDER_HIDDEN: 'Ponuda pomoći je sakrivena',
  REPORT_OPEN: 'Prijava je ponovo otvorena',
  REPORT_IN_REVIEW: 'Prijava je uzeta u rad',
  REPORT_RESOLVED: 'Prijava je rešena',
  REPORT_DISMISSED: 'Prijava je odbačena',
  CATEGORY_CREATED: 'Dodata je kategorija',
  CATEGORY_UPDATED: 'Izmenjena je kategorija',
  NOTIFICATIONS_RETRIED: 'Ponovo su pokrenute neuspele poruke',
  ADMIN_CREATED_ON_SERVER: 'Na serveru je napravljen administratorski nalog',
  ADMIN_GRANTED_ON_SERVER: 'Na serveru je dodeljena administratorska uloga',
  ADMIN_REVOKED_ON_SERVER: 'Na serveru je oduzeta administratorska uloga',
  BACKUP_RESTORED_ON_SERVER: 'Na serveru je vraćena rezervna kopija',
};

export const CONSENT_TYPE_LABELS: Record<ConsentType, string> = {
  PRIVACY_POLICY: 'Politika privatnosti',
  TERMS_OF_USE: 'Uslovi korišćenja',
  PUBLIC_PHONE: 'Javno prikazivanje broja telefona',
  PUBLIC_PROJECT: 'Javno prikazivanje opisa i fotografija',
  COMPLETED_SHOWCASE: 'Prikaz među završenim obnovama',
  OFFER_CONTACT: 'Prosleđivanje kontakta porodici',
  PUBLIC_RECOGNITION: 'Javno navođenje kao donatora',
  PUBLIC_PROVIDER: 'Javni prikaz ponude pomoći',
};

export const PLURALS = {
  family: ['porodica', 'porodice', 'porodica'],
  project: ['projekat', 'projekta', 'projekata'],
  requirement: ['potreba', 'potrebe', 'potreba'],
  material: ['stavka', 'stavke', 'stavki'],
  service: ['usluga', 'usluge', 'usluga'],
  photo: ['fotografija', 'fotografije', 'fotografija'],
  offer: ['ponuda', 'ponude', 'ponuda'],
  visit: ['poseta', 'posete', 'poseta'],
  provider: ['ponuda pomoći', 'ponude pomoći', 'ponuda pomoći'],
  day: ['dan', 'dana', 'dana'],
  result: ['rezultat', 'rezultata', 'rezultata'],
} as const satisfies Record<string, PluralForms>;
