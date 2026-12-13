import type { ConsentType } from './enums.js';

interface ConsentDocument {
  /** Stored with every consent. Change it whenever the meaning of the text changes. */
  version: string;
  text: string;
}

/**
 * The exact sentences people agree to. The API stores the version, so it is always possible to show
 * what somebody accepted and when.
 *
 * LEGAL REVIEW REQUIRED before production: see docs/privacy.md.
 */
export const CONSENT_DOCUMENTS: Record<ConsentType, ConsentDocument> = {
  PRIVACY_POLICY: {
    // 1.1: visits are recorded, with the IP address.
    version: '1.1',
    text: 'Razumem kako se obrađuju moji lični podaci, kako je opisano u politici privatnosti.',
  },
  TERMS_OF_USE: {
    version: '1.0',
    text: 'Prihvatam uslove korišćenja.',
  },
  PUBLIC_PHONE: {
    version: '1.0',
    text: 'Dajem saglasnost da moj broj telefona bude prikazan na javnoj stranici projekta. Razumem da svako ko poseti stranicu može da vidi, prepiše ili sačuva broj i da platforma to ne može u potpunosti da spreči. Saglasnost mogu da povučem u svakom trenutku.',
  },
  PUBLIC_PROJECT: {
    version: '1.0',
    text: 'Dajem saglasnost da opis štete, potrebe i fotografije budu javno objavljeni. Potvrđujem da imam pravo da ih objavim i da se na fotografijama ne vide lica dece, lična dokumenta ni drugi privatni podaci.',
  },
  COMPLETED_SHOWCASE: {
    version: '1.0',
    text: 'Dajem saglasnost da projekat posle završetka ostane prikazan među završenim obnovama.',
  },
  OFFER_CONTACT: {
    version: '1.0',
    text: 'Dajem saglasnost da moje ime i kontakt budu prosleđeni porodici kojoj nudim pomoć, samo radi dogovora oko ove ponude.',
  },
  PUBLIC_RECOGNITION: {
    version: '1.0',
    text: 'Dajem saglasnost da se naziv naše organizacije navede uz pomoć koju je porodica potvrdila.',
  },
  PUBLIC_PROVIDER: {
    version: '1.0',
    text: 'Pomoć nudim besplatno. Dajem saglasnost da ime ili naziv, opis ponude i broj telefona budu javno prikazani na spisku onih koji nude pomoć. Razumem da svako može da vidi i prepiše broj. Ponudu mogu da sakrijem ili obrišem u svakom trenutku.',
  },
};
