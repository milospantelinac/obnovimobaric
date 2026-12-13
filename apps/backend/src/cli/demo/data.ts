import type {
  ContactMethod,
  DamageType,
  ImageKind,
  SafetyAssessmentStatus,
} from '@obnovimo/shared';
import type {
  MaterialRequirementInput,
  OfferInput,
  OrganizationInput,
  ProviderInput,
  ServiceRequirementInput,
} from '@obnovimo/shared/schemas';
import type { Crop, HouseState } from './illustrations.js';

/**
 * Everything in this file is made up: the families, the houses and the damage. Names carry the word
 * "primer", addresses use example.com and the phone numbers can't be assigned to anybody.
 */

export const DEMO_PASSWORD = 'demo lozinka za razvoj';

export const DEMO_USERS = {
  admin: { email: 'admin@example.com', name: 'Administrator (primer)' },
  jovanovic: { email: 'porodica@example.com', name: 'Porodica Jovanović (primer)' },
  nikolic: { email: 'porodica2@example.com', name: 'Porodica Nikolić (primer)' },
  ilic: { email: 'porodica3@example.com', name: 'Milan i Nada Ilić (primer)' },
  pavlovic: { email: 'porodica4@example.com', name: 'Porodica Pavlović (primer)' },
  markovic: { email: 'porodica5@example.com', name: 'Porodica Marković (primer)' },
  stankovic: { email: 'porodica6@example.com', name: 'Porodica Stanković (primer)' },
  donor: { email: 'donator@example.com', name: 'Dragan Primer' },
  company: { email: 'firma@example.com', name: 'Ana Primer' },
  carrier: { email: 'prevoz@example.com', name: 'Zoran Primer' },
  warehouse: { email: 'stovariste@example.com', name: 'Ivana Primer' },
  craftsman: { email: 'majstor@example.com', name: 'Miloš Primer' },
  engineer: { email: 'inzenjer@example.com', name: 'Jelena Primer' },
  driver: { email: 'kombi@example.com', name: 'Petar Primer' },
  electrician: { email: 'elektricar@example.com', name: 'Goran Primer' },
} as const;
export type DemoUser = keyof typeof DEMO_USERS;

type WithCategory<T> = Omit<T, 'categoryId' | 'type'> & { category: string };

export interface DemoImage {
  house: HouseState;
  crop?: Crop;
  kind: ImageKind;
  alt: string;
  /** Index of the "before" picture that this one follows. */
  after?: number;
}

/** Things that happen to a project, in order. `day` counts back from today. */
export type DemoEvent =
  | { day: number; type: 'submit' }
  | { day: number; type: 'approve'; urgent?: string[] }
  | { day: number; type: 'requestChanges'; reason: string }
  | { day: number; type: 'start' }
  | { day: number; type: 'complete' }
  | { day: number; type: 'update'; title?: string; body: string }
  | { day: number; type: 'photos'; images: DemoImage[] }
  | { day: number; type: 'deliver'; need: string; quantity: number; from?: string }
  | { day: number; type: 'work'; need: string; scope: string; completes: boolean; from?: string }
  | {
      day: number;
      type: 'offer';
      need: string;
      as?: DemoUser;
      offer: Omit<OfferInput, 'privacyConsent'>;
      answer?: { action: 'ACCEPT' } | { action: 'SCHEDULE'; scheduledFor: string };
      delivered?: number;
    };

export interface DemoProject {
  owner: DemoUser;
  createdDay: number;
  title: string;
  area: string;
  description: string;
  damageDescription?: string;
  assistanceSummary?: string;
  completedWorkSummary?: string;
  damageTypes: DamageType[];
  safety: SafetyAssessmentStatus;
  contact: {
    displayName: string;
    phone: string;
    hours: string;
    methods: ContactMethod[];
    publish: boolean;
  };
  images: DemoImage[];
  materials: WithCategory<MaterialRequirementInput>[];
  services: WithCategory<ServiceRequirementInput>[];
  events: DemoEvent[];
}

const NOT_A_PHOTO = 'Ilustracija, nije fotografija stvarne kuće';

const windowsHouse: HouseState = {
  floors: 1,
  windows: 'broken',
  roof: 'repaired',
  facade: 'cracked',
  door: 'new',
  debris: true,
  seed: 3,
};

const roofHouse: HouseState = {
  floors: 1,
  windows: 'new',
  roof: 'damaged',
  facade: 'patched',
  door: 'new',
  debris: true,
  seed: 12,
};

const elderlyHouse: HouseState = {
  floors: 1,
  windows: 'boarded',
  roof: 'repaired',
  facade: 'cracked',
  door: 'missing',
  debris: false,
  seed: 21,
};

const atticHouse: HouseState = {
  floors: 2,
  windows: 'new',
  roof: 'covered',
  facade: 'patched',
  door: 'new',
  debris: false,
  seed: 8,
};

const bathroomHouse: HouseState = {
  floors: 2,
  windows: 'new',
  roof: 'repaired',
  facade: 'cracked',
  door: 'new',
  debris: false,
  seed: 34,
};

const finishedHouse: HouseState = {
  floors: 1,
  windows: 'broken',
  roof: 'repaired',
  facade: 'cracked',
  door: 'missing',
  debris: true,
  seed: 40,
};

const yardHouse: HouseState = {
  floors: 1,
  windows: 'new',
  roof: 'repaired',
  facade: 'cracked',
  door: 'new',
  debris: true,
  seed: 55,
};

const DETAIL: Crop = { x: 0.22, y: 0.44, width: 0.36 };
const ROOF_DETAIL: Crop = { x: 0.24, y: 0.24, width: 0.42 };

export const DEMO_PROJECTS: DemoProject[] = [
  {
    owner: 'jovanovic',
    createdDay: 25,
    title: 'Obnova prozora i fasade porodične kuće',
    area: 'kod osnovne škole',
    description:
      'Na kući su popucali svi prozori sa ulične strane, a deo fasade je otpao. U kući živi petoro nas, od toga dvoje dece školskog uzrasta.\n\nProzori su privremeno zatvoreni najlonom, pa je najvažnije da što pre zatvorimo kuću. Posle toga dolaze na red fasada i izolacija.',
    damageDescription:
      'Šest prozora je potpuno uništeno, a na ostalima treba zameniti samo staklo. Na uličnom zidu je otpao malter na nekoliko mesta i vide se pukotine oko prozora.',
    assistanceSummary:
      'Najviše nam znače prozori i neko ko ume da ih ugradi. Mi možemo da pomognemo oko svega što ne traži majstora.',
    completedWorkSummary: 'Raščistili smo dvorište i izneli polomljeno staklo iz svih soba.',
    damageTypes: ['OTHER'],
    safety: 'REPORTED_DONE',
    contact: {
      displayName: 'Porodica Jovanović (primer)',
      phone: '060 000 001',
      hours: 'svakog dana od 9 do 20 časova',
      methods: ['PHONE_CALL', 'VIBER'],
      publish: true,
    },
    images: [
      { house: windowsHouse, kind: 'BEFORE', alt: `Kuća sa polomljenim prozorima. ${NOT_A_PHOTO}` },
      {
        house: windowsHouse,
        crop: DETAIL,
        kind: 'BEFORE',
        alt: `Polomljen prozor i otpao malter ispod njega. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'pvc-stolarija',
        title: 'PVC prozori sa dvoslojnim staklom',
        description: 'Dvokrilni, bele boje. Odgovaraju i polovni ako su u dobrom stanju.',
        requiredQuantity: 6,
        unit: 'PIECE',
        dimensions: '120 × 140 cm',
        specifications: 'Dubina profila najmanje 70 mm. Potrebne su i prozorske daske.',
        condition: 'NEW_OR_REUSABLE',
        priority: 'URGENT',
        urgencyCriterion: 'EXPOSED_TO_WEATHER',
      },
      {
        category: 'staklo',
        title: 'Staklo za postojeće prozore',
        requiredQuantity: 14,
        unit: 'SQUARE_METER',
        dimensions: 'debljina 4 mm',
        condition: 'NEW_ONLY',
        priority: 'HIGH',
      },
      {
        category: 'termoizolacija',
        title: 'Stiropor za fasadu',
        requiredQuantity: 85,
        unit: 'SQUARE_METER',
        dimensions: 'debljina 10 cm',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
      },
      {
        category: 'malter',
        title: 'Fasadni lepak i malter',
        requiredQuantity: 40,
        unit: 'BAG',
        specifications: 'Vreće od 25 kg.',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
      },
    ],
    services: [
      {
        category: 'staklorezacki-radovi',
        title: 'Zamena stakla na postojećim prozorima',
        priority: 'HIGH',
        estimatedScope: '5 prozora',
        estimatedDuration: 'jedan dan',
        workersNeeded: 1,
      },
      {
        category: 'montaza-prozora-i-vrata',
        title: 'Ugradnja PVC prozora',
        description: 'Stare ramove ćemo skinuti sami. Potreban je majstor sa alatom.',
        priority: 'HIGH',
        estimatedScope: '6 prozora',
        estimatedDuration: 'dva dana',
        workersNeeded: 2,
        requiredQualifications: 'Iskustvo u ugradnji PVC stolarije',
      },
      {
        category: 'fasaderski-radovi',
        title: 'Izrada fasade na uličnom zidu',
        priority: 'NORMAL',
        estimatedScope: '85 m²',
        estimatedDuration: 'oko nedelju dana',
        workersNeeded: 3,
        safetyRestrictions: 'Potrebna je skela. Pod skelom se ne prolazi dok radovi traju.',
      },
    ],
    events: [
      { day: 24, type: 'submit' },
      { day: 23, type: 'approve', urgent: ['PVC prozori sa dvoslojnim staklom'] },
      {
        day: 20,
        type: 'offer',
        need: 'Staklo za postojeće prozore',
        offer: {
          donorName: 'Staklar Primer',
          phone: '060 000 021',
          quantity: 8.5,
          description: 'Imam 8,5 kvadrata stakla debljine 4 mm, mogu i da ga isečem po meri.',
          availability: 'radnim danima posle 16 časova',
        },
        answer: { action: 'SCHEDULE', scheduledFor: 'utorak, u 17 časova' },
        delivered: 8.5,
      },
      { day: 18, type: 'start' },
      {
        day: 16,
        type: 'work',
        need: 'Zamena stakla na postojećim prozorima',
        scope: 'Zamenjeno staklo na svih pet prozora',
        completes: true,
        from: 'Staklar Primer',
      },
      {
        day: 12,
        type: 'offer',
        need: 'PVC prozori sa dvoslojnim staklom',
        as: 'company',
        offer: {
          donorName: 'Stolarija Primer',
          email: 'firma@example.com',
          quantity: 2,
          description: 'Imamo dva nova prozora ovih dimenzija koja su ostala od otkazanog posla.',
          availability: 'možemo da dovezemo',
          asOrganization: true,
        },
        answer: { action: 'ACCEPT' },
        delivered: 2,
      },
      {
        day: 11,
        type: 'update',
        title: 'Stigla prva dva prozora',
        body: 'Hvala svima koji zovu i pitaju kako mogu da pomognu. Dečja soba je posle mnogo dana ponovo topla. Ostalo je još četiri prozora.',
      },
      {
        day: 2,
        type: 'offer',
        need: 'Ugradnja PVC prozora',
        as: 'donor',
        offer: {
          donorName: 'Dragan Primer',
          phone: '060 000 022',
          email: 'donator@example.com',
          description: 'Bavim se ugradnjom stolarije petnaest godina, imam svoj alat.',
          availability: 'ovaj i sledeći vikend',
          message: 'Javite mi samo kada stignu prozori.',
        },
        answer: { action: 'ACCEPT' },
      },
      {
        day: 1,
        type: 'offer',
        need: 'Stiropor za fasadu',
        offer: {
          donorName: 'Jelena Primer',
          phone: '060 000 023',
          quantity: 30,
          description: 'Ostalo nam je oko 30 kvadrata stiropora od naše fasade, debljina 10 cm.',
          availability: 'subotom, potreban je prevoz',
        },
      },
    ],
  },
  {
    owner: 'nikolic',
    createdDay: 20,
    title: 'Popravka krova pre kiša',
    area: 'blizu Save',
    description:
      'Krov je oštećen na jednoj strani, pa voda ulazi na tavan. Privremeno smo ga pokrili ceradom, ali to ne drži kada duva jak vetar.\n\nDrvena konstrukcija je popravljena uz pomoć komšija. Sada nam nedostaje crep i krovopokrivač.',
    damageDescription: 'Oštećeno je oko 90 kvadrata krova, uglavnom crep i letve.',
    damageTypes: ['STORM'],
    safety: 'REPORTED_DONE',
    contact: {
      displayName: 'Goran Nikolić (primer)',
      phone: '060 000 002',
      hours: 'posle 16 časova',
      methods: ['PHONE_CALL', 'SMS', 'WHATSAPP'],
      publish: true,
    },
    images: [
      { house: roofHouse, kind: 'BEFORE', alt: `Kuća sa oštećenim krovom. ${NOT_A_PHOTO}` },
      {
        house: roofHouse,
        crop: ROOF_DETAIL,
        kind: 'BEFORE',
        alt: `Rupa na krovu kroz koju se vide rogovi. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'crep',
        title: 'Crep mediteran',
        requiredQuantity: 1200,
        unit: 'PIECE',
        specifications: 'Crvene boje. Može i polovan, ako nije napukao.',
        condition: 'NEW_OR_REUSABLE',
        priority: 'HIGH',
      },
      {
        category: 'drvena-gradja',
        title: 'Rogovi i letve',
        requiredQuantity: 3.5,
        unit: 'CUBIC_METER',
        dimensions: 'rogovi 12 × 14 cm, letve 5 × 3 cm',
        condition: 'NEW_ONLY',
        priority: 'HIGH',
      },
      {
        category: 'hidroizolacija',
        title: 'Paropropusna folija za krov',
        requiredQuantity: 110,
        unit: 'SQUARE_METER',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
      },
    ],
    services: [
      {
        category: 'tesarski-radovi',
        title: 'Popravka krovne konstrukcije',
        priority: 'HIGH',
        estimatedScope: 'zamena 8 rogova i letvi',
        estimatedDuration: 'tri dana',
        workersNeeded: 2,
      },
      {
        category: 'krovopokrivacki-radovi',
        title: 'Pokrivanje krova crepom',
        priority: 'HIGH',
        estimatedScope: '90 m²',
        estimatedDuration: 'dva do tri dana',
        workersNeeded: 3,
        requiredQualifications: 'Iskustvo u radu na visini',
        safetyRestrictions: 'Na krov se penju samo osigurani majstori.',
      },
      {
        category: 'odvoz-otpada',
        title: 'Odvoz starog crepa i građe',
        priority: 'LOW',
        estimatedScope: 'oko dve prikolice',
      },
    ],
    events: [
      { day: 19, type: 'submit' },
      { day: 19, type: 'approve' },
      { day: 15, type: 'deliver', need: 'Rogovi i letve', quantity: 3.5, from: 'strugara' },
      {
        day: 15,
        type: 'deliver',
        need: 'Paropropusna folija za krov',
        quantity: 110,
        from: 'komšija',
      },
      { day: 14, type: 'start' },
      {
        day: 10,
        type: 'work',
        need: 'Popravka krovne konstrukcije',
        scope: 'Zamenjeno osam rogova i postavljene nove letve',
        completes: true,
      },
      { day: 7, type: 'deliver', need: 'Crep mediteran', quantity: 700, from: 'stovarište' },
      {
        day: 6,
        type: 'update',
        body: 'Konstrukcija je gotova i folija je postavljena, pa voda više ne ulazi. Crepa imamo za nešto više od pola krova.',
      },
      {
        day: 6,
        type: 'photos',
        images: [
          {
            house: { ...roofHouse, roof: 'covered', scaffold: true, debris: false },
            kind: 'PROGRESS',
            alt: `Skela uz kuću i krov pokriven folijom. ${NOT_A_PHOTO}`,
          },
        ],
      },
    ],
  },
  {
    owner: 'ilic',
    createdDay: 8,
    title: 'Vrata i prozori za kuću starijeg bračnog para',
    area: 'centar',
    description:
      'Supruga i ja smo u osamdesetim godinama i živimo sami. Ulazna vrata su izvaljena, a četiri prozora su zatvorena daskama.\n\nMožete da nam ostavite ponudu preko stranice. Zet nam pomaže oko poruka i javiće se svima.',
    damageTypes: ['OTHER'],
    safety: 'UNSURE',
    contact: {
      displayName: 'Milan i Nada Ilić (primer)',
      phone: '060 000 003',
      hours: '',
      methods: ['PHONE_CALL'],
      publish: false,
    },
    images: [
      {
        house: elderlyHouse,
        kind: 'BEFORE',
        alt: `Kuća sa zakovanim prozorima i bez ulaznih vrata. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'vrata',
        title: 'Ulazna vrata',
        requiredQuantity: 1,
        unit: 'PIECE',
        dimensions: '100 × 205 cm',
        condition: 'NEW_OR_REUSABLE',
        priority: 'URGENT',
        urgencyCriterion: 'CANNOT_BE_SECURED',
      },
      {
        category: 'prozori',
        title: 'Prozori',
        requiredQuantity: 4,
        unit: 'PIECE',
        dimensions: '100 × 120 cm',
        condition: 'NEW_OR_REUSABLE',
        priority: 'HIGH',
      },
    ],
    services: [
      {
        category: 'montaza-prozora-i-vrata',
        title: 'Ugradnja vrata i prozora',
        priority: 'HIGH',
        estimatedScope: 'jedna vrata i četiri prozora',
        estimatedDuration: 'jedan do dva dana',
        workersNeeded: 2,
      },
      {
        category: 'procena-konstruktivnih-ostecenja',
        title: 'Pregled pukotina na nosećem zidu',
        priority: 'HIGH',
        estimatedScope: 'jedan izlazak na teren',
        requiredQualifications: 'Licencirani građevinski inženjer',
      },
    ],
    events: [
      { day: 7, type: 'submit' },
      { day: 6, type: 'approve', urgent: ['Ulazna vrata'] },
    ],
  },
  {
    owner: 'pavlovic',
    createdDay: 12,
    title: 'Sanacija potkrovlja i tavanice',
    area: 'kod doma kulture',
    description:
      'Voda je prodrla kroz krov i uništila izolaciju i gipsane ploče u potkrovlju. Krov je u međuvremenu popravljen, a sada treba obnoviti unutrašnjost.\n\nU potkrovlju su dve sobe u kojima su živela naša odrasla deca sa porodicama.',
    damageDescription: 'Uništene su gipsane ploče i mineralna vuna na oko 60 kvadrata.',
    damageTypes: ['STORM', 'OTHER'],
    safety: 'REPORTED_NOT_NEEDED',
    contact: {
      displayName: 'Vesna Pavlović (primer)',
      phone: '060 000 004',
      hours: 'od 10 do 18 časova',
      methods: ['PHONE_CALL', 'VIBER', 'WHATSAPP'],
      publish: true,
    },
    images: [
      {
        house: atticHouse,
        kind: 'BEFORE',
        alt: `Spratna kuća sa ceradom na delu krova. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'gipsane-ploce',
        title: 'Gipsane ploče za tavanicu',
        requiredQuantity: 85,
        unit: 'SQUARE_METER',
        dimensions: 'debljina 12,5 mm',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
      },
      {
        category: 'termoizolacija',
        title: 'Mineralna vuna',
        requiredQuantity: 60,
        unit: 'SQUARE_METER',
        dimensions: 'debljina 15 cm',
        condition: 'NEW_ONLY',
        priority: 'HIGH',
      },
      {
        category: 'boje-i-premazi',
        title: 'Bela poludisperzija',
        requiredQuantity: 45,
        unit: 'LITER',
        condition: 'NEW_ONLY',
        priority: 'LOW',
      },
    ],
    services: [
      {
        category: 'ostale-usluge',
        title: 'Postavljanje gipsanih ploča',
        priority: 'NORMAL',
        estimatedScope: '85 m²',
        estimatedDuration: 'četiri dana',
        workersNeeded: 2,
      },
      {
        category: 'molerski-radovi',
        title: 'Krečenje dve sobe',
        priority: 'LOW',
        estimatedScope: 'oko 120 m²',
        workersNeeded: 2,
      },
    ],
    events: [
      { day: 11, type: 'submit' },
      { day: 10, type: 'approve' },
      { day: 5, type: 'deliver', need: 'Gipsane ploče za tavanicu', quantity: 30.5 },
      {
        day: 3,
        type: 'offer',
        need: 'Krečenje dve sobe',
        as: 'donor',
        offer: {
          donorName: 'Dragan Primer',
          email: 'donator@example.com',
          description: 'Brat i ja možemo da okrečimo obe sobe za jedan vikend.',
          availability: 'vikendom',
        },
      },
    ],
  },
  {
    owner: 'markovic',
    createdDay: 5,
    title: 'Obnova kupatila i vodovodnih instalacija',
    area: 'naselje iznad pruge',
    description:
      'Pukle su vodovodne cevi u zidu kupatila, pa smo morali da skinemo pločice sa dva zida. Vodu trenutno imamo samo u kuhinji.\n\nPotrebni su nam pločice, osnovni vodovodni materijal i majstor koji bi to uradio kako treba.',
    damageTypes: ['OTHER'],
    safety: 'REPORTED_NOT_NEEDED',
    contact: {
      displayName: 'Ivana Marković (primer)',
      phone: '060 000 005',
      hours: 'u bilo koje doba dana',
      methods: ['PHONE_CALL', 'SMS'],
      publish: true,
    },
    images: [
      {
        house: bathroomHouse,
        kind: 'BEFORE',
        alt: `Spratna kuća sa pukotinama na fasadi. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'keramicke-plocice',
        title: 'Zidne pločice za kupatilo',
        description: 'Bilo koja svetla boja, važno je samo da ih ima dovoljno u istoj seriji.',
        requiredQuantity: 32,
        unit: 'SQUARE_METER',
        condition: 'NEW_OR_REUSABLE',
        priority: 'NORMAL',
      },
      {
        category: 'vodovodni-materijal',
        title: 'Cevi i spojnice za vodu',
        requiredQuantity: 1,
        unit: 'SET',
        specifications: 'PPR cevi prečnika 20 mm, oko 25 metara, sa kolenima i ventilima.',
        condition: 'NEW_ONLY',
        priority: 'URGENT',
        urgencyCriterion: 'NO_HEATING_POWER_OR_WATER',
      },
    ],
    services: [
      {
        category: 'vodoinstalaterski-radovi',
        title: 'Zamena vodovodnih cevi u kupatilu',
        priority: 'URGENT',
        urgencyCriterion: 'NO_HEATING_POWER_OR_WATER',
        estimatedDuration: 'jedan do dva dana',
        workersNeeded: 1,
      },
      {
        category: 'keramicarski-radovi',
        title: 'Postavljanje pločica',
        priority: 'NORMAL',
        estimatedScope: '32 m²',
        workersNeeded: 1,
      },
    ],
    events: [
      { day: 4, type: 'submit' },
      {
        day: 3,
        type: 'approve',
        urgent: ['Cevi i spojnice za vodu', 'Zamena vodovodnih cevi u kupatilu'],
      },
    ],
  },
  {
    owner: 'stankovic',
    createdDay: 48,
    title: 'Zamena prozora, vrata i fasade',
    area: 'kod fudbalskog igrališta',
    description:
      'Kuća je ostala bez prozora i ulaznih vrata, a fasada je bila oštećena sa svih strana. Za nešto više od mesec dana, uz pomoć mnogo dobrih ljudi, ponovo je dom.\n\nHvala svakome ko je doneo materijal, odvojio dan za rad ili samo pozvao da pita kako smo.',
    damageTypes: ['OTHER'],
    safety: 'REPORTED_DONE',
    contact: {
      displayName: 'Porodica Stanković (primer)',
      phone: '060 000 006',
      hours: 'posle 17 časova',
      methods: ['PHONE_CALL'],
      publish: true,
    },
    images: [
      {
        house: finishedHouse,
        kind: 'BEFORE',
        alt: `Kuća sa polomljenim prozorima i bez vrata. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'pvc-stolarija',
        title: 'PVC prozori',
        requiredQuantity: 5,
        unit: 'PIECE',
        dimensions: '140 × 140 cm',
        condition: 'NEW_OR_REUSABLE',
        priority: 'HIGH',
      },
      {
        category: 'vrata',
        title: 'Ulazna vrata',
        requiredQuantity: 1,
        unit: 'PIECE',
        condition: 'NEW_OR_REUSABLE',
        priority: 'HIGH',
      },
      {
        category: 'fasada',
        title: 'Završni sloj fasade',
        requiredQuantity: 140,
        unit: 'SQUARE_METER',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
      },
    ],
    services: [
      {
        category: 'montaza-prozora-i-vrata',
        title: 'Ugradnja prozora i vrata',
        priority: 'HIGH',
        estimatedDuration: 'dva dana',
        workersNeeded: 2,
      },
      {
        category: 'fasaderski-radovi',
        title: 'Izrada fasade',
        priority: 'NORMAL',
        estimatedScope: '140 m²',
        workersNeeded: 3,
      },
    ],
    events: [
      { day: 47, type: 'submit' },
      { day: 46, type: 'approve' },
      {
        day: 42,
        type: 'offer',
        need: 'PVC prozori',
        as: 'company',
        offer: {
          donorName: 'Stolarija Primer',
          email: 'firma@example.com',
          quantity: 5,
          description: 'Možemo da izradimo i doniramo svih pet prozora.',
          asOrganization: true,
        },
        answer: { action: 'SCHEDULE', scheduledFor: 'petak pre podne' },
        delivered: 5,
      },
      { day: 41, type: 'deliver', need: 'Ulazna vrata', quantity: 1, from: 'rođaci' },
      { day: 40, type: 'start' },
      {
        day: 36,
        type: 'work',
        need: 'Ugradnja prozora i vrata',
        scope: 'Ugrađeno pet prozora i ulazna vrata',
        completes: true,
      },
      { day: 24, type: 'deliver', need: 'Završni sloj fasade', quantity: 90 },
      { day: 20, type: 'deliver', need: 'Završni sloj fasade', quantity: 50 },
      {
        day: 8,
        type: 'work',
        need: 'Izrada fasade',
        scope: 'Završena fasada na celoj kući',
        completes: true,
      },
      {
        day: 6,
        type: 'photos',
        images: [
          {
            house: {
              ...finishedHouse,
              windows: 'new',
              facade: 'finished',
              door: 'new',
              debris: false,
            },
            kind: 'AFTER',
            alt: `Ista kuća sa novim prozorima, vratima i fasadom. ${NOT_A_PHOTO}`,
            after: 0,
          },
        ],
      },
      { day: 5, type: 'complete' },
    ],
  },
  {
    owner: 'stankovic',
    createdDay: 3,
    title: 'Raščišćavanje dvorišta i popravka ograde',
    area: 'kod fudbalskog igrališta',
    description:
      'U dvorištu moje majke je ostalo mnogo šuta od srušene pomoćne zgrade, a deo zidane ograde je pao prema ulici.\n\nPotrebno je odvesti šut i ponovo ozidati oko dvanaest metara ograde.',
    damageTypes: ['OTHER'],
    safety: 'REPORTED_DONE',
    contact: {
      displayName: 'Porodica Stanković (primer)',
      phone: '060 000 006',
      hours: 'posle 17 časova',
      methods: ['PHONE_CALL'],
      publish: true,
    },
    images: [{ house: yardHouse, kind: 'BEFORE', alt: `Gomila šuta pored kuće. ${NOT_A_PHOTO}` }],
    materials: [
      {
        category: 'cigla-i-blokovi',
        title: 'Giter blokovi za ogradu',
        requiredQuantity: 300,
        unit: 'PIECE',
        dimensions: '25 × 19 × 19 cm',
        condition: 'NEW_OR_REUSABLE',
        priority: 'NORMAL',
      },
      {
        category: 'cement',
        title: 'Cement',
        requiredQuantity: 25,
        unit: 'BAG',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
      },
    ],
    services: [
      {
        category: 'bezbedno-rasciscavanje',
        title: 'Pomoć pri utovaru šuta',
        priority: 'NORMAL',
        estimatedDuration: 'jedan dan',
        workersNeeded: 6,
      },
      {
        category: 'odvoz-otpada',
        title: 'Kamion za odvoz šuta',
        priority: 'HIGH',
        estimatedScope: 'oko 12 m³',
      },
      {
        category: 'zidarski-radovi',
        title: 'Zidanje ograde',
        priority: 'NORMAL',
        estimatedScope: '12 metara, visina 1,2 m',
        workersNeeded: 2,
      },
    ],
    events: [
      { day: 2, type: 'submit' },
      { day: 2, type: 'approve' },
    ],
  },
  {
    owner: 'nikolic',
    createdDay: 1,
    title: 'Zaštita tavana i dimnjaka pre zime',
    area: 'blizu Save',
    description:
      'Na drugoj kući u istom dvorištu dimnjak je napukao, a deo tavana je otvoren. Tu živi naša baka, koja se greje na drva.\n\nDok se dimnjak ne popravi, peć ne sme da se loži.',
    damageTypes: ['STORM'],
    safety: 'REQUIRED',
    contact: {
      displayName: 'Goran Nikolić (primer)',
      phone: '060 000 002',
      hours: 'posle 16 časova',
      methods: ['PHONE_CALL'],
      publish: true,
    },
    images: [
      {
        house: { ...roofHouse, windows: 'boarded', seed: 77 },
        kind: 'BEFORE',
        alt: `Mala kuća sa oštećenim krovom. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'cigla-i-blokovi',
        title: 'Šamotna cigla za dimnjak',
        requiredQuantity: 180,
        unit: 'PIECE',
        condition: 'NEW_ONLY',
        priority: 'URGENT',
        urgencyCriterion: 'NO_HEATING_POWER_OR_WATER',
      },
    ],
    services: [
      {
        category: 'zidarski-radovi',
        title: 'Zidanje dimnjaka',
        priority: 'URGENT',
        urgencyCriterion: 'NO_HEATING_POWER_OR_WATER',
        requiredQualifications: 'Iskusan zidar, uz pregled dimničara pre prve upotrebe',
      },
    ],
    events: [{ day: 0, type: 'submit' }],
  },
  {
    owner: 'jovanovic',
    createdDay: 10,
    title: 'Popravka pomoćne zgrade',
    area: 'kod osnovne škole',
    description:
      'Pomoćna zgrada u kojoj držimo ogrev ima oštećen krov i jedan zid. Nije hitno, ali bismo voleli da je popravimo do proleća.',
    damageTypes: ['OTHER'],
    safety: 'UNSURE',
    contact: {
      displayName: 'Porodica Jovanović (primer)',
      phone: '060 000 001',
      hours: 'svakog dana od 9 do 20 časova',
      methods: ['PHONE_CALL'],
      publish: false,
    },
    images: [
      {
        house: { ...roofHouse, windows: 'boarded', door: 'missing', seed: 91 },
        kind: 'BEFORE',
        alt: `Pomoćna zgrada sa oštećenim krovom. ${NOT_A_PHOTO}`,
      },
    ],
    materials: [
      {
        category: 'crep',
        title: 'Crep',
        requiredQuantity: 250,
        unit: 'PIECE',
        condition: 'NEW_OR_REUSABLE',
        priority: 'LOW',
      },
    ],
    services: [],
    events: [
      { day: 9, type: 'submit' },
      {
        day: 8,
        type: 'requestChanges',
        reason:
          'Hvala na prijavi. Molimo Vas da dodate jednu fotografiju oštećenog zida i da napišete od čega je zid ozidan, da bi ljudi znali koji materijal da donesu.',
      },
    ],
  },
];

export interface DemoOrganization {
  owner: DemoUser;
  day: number;
  data: OrganizationInput;
  publish: boolean;
}

export const DEMO_ORGANIZATIONS: DemoOrganization[] = [
  {
    owner: 'company',
    day: 60,
    publish: true,
    data: {
      name: 'Stolarija Primer (demo)',
      website: 'https://example.com',
      businessActivity: 'Izrada i ugradnja PVC i ALU stolarije',
      description:
        'Izmišljena firma za prikaz profila organizacije. Pomaže porodicama izradom prozora i vrata.',
      assistanceTypes: ['MATERIAL', 'CRAFT'],
      contactPhone: '060 000 031',
      contactEmail: 'firma@example.com',
      contactPublic: true,
      recognitionConsent: true,
    },
  },
  {
    owner: 'carrier',
    day: 2,
    publish: false,
    data: {
      name: 'Prevoz Primer (demo)',
      businessActivity: 'Prevoz građevinskog materijala',
      description: 'Izmišljena firma koja čeka pregled administratora.',
      assistanceTypes: ['TRANSPORT', 'MACHINERY'],
      contactPublic: false,
      recognitionConsent: true,
    },
  },
];

/** For the public list of those who offer help. The last one waits for an administrator. */
export const DEMO_PROVIDERS: {
  owner: DemoUser;
  day: number;
  publish: boolean;
  data: Omit<ProviderInput, 'publicConsent'>;
}[] = [
  {
    owner: 'warehouse',
    day: 8,
    publish: true,
    data: {
      kind: 'COMPANY',
      name: 'Stovarište Primer (demo)',
      assistanceTypes: ['MATERIAL', 'TRANSPORT'],
      description:
        'Crep, letve, stiropor, gips-karton ploče i lepak iz zaliha. Za porodice iz Bariča i okoline dovozimo do kapije.',
      area: 'Obrenovac i okolina',
      phone: '060 000 041',
      contactHours: 'radnim danima od 8 do 16',
      contactMethods: ['PHONE_CALL', 'VIBER'],
    },
  },
  {
    owner: 'craftsman',
    day: 7,
    publish: true,
    data: {
      kind: 'PERSON',
      name: 'Miloš, krovopokrivač (demo)',
      assistanceTypes: ['CRAFT'],
      description:
        'Radim krovove i limariju. Slobodan sam vikendom i imam svoj alat i skelu. Dolazim sa još jednim majstorom.',
      area: 'Barič, Mislođin, Umka',
      phone: '060 000 042',
      contactHours: 'posle 17 časova',
      contactMethods: ['PHONE_CALL', 'SMS', 'WHATSAPP'],
    },
  },
  {
    owner: 'engineer',
    day: 5,
    publish: true,
    data: {
      kind: 'PERSON',
      name: 'Jelena, građevinski inženjer (demo)',
      assistanceTypes: ['EXPERT'],
      description:
        'Pregled pukotina i nosećih zidova, predmer materijala i savet kojim redom da se radi. Mogu da dođem ili da pogledam fotografije.',
      area: 'Beograd i okolina',
      phone: '060 000 043',
      contactHours: 'svakog dana od 10 do 20',
      contactMethods: ['PHONE_CALL', 'VIBER', 'WHATSAPP'],
    },
  },
  {
    owner: 'driver',
    day: 3,
    publish: true,
    data: {
      kind: 'PERSON',
      name: 'Petar, kombi prevoz (demo)',
      assistanceTypes: ['TRANSPORT', 'VOLUNTEER'],
      description:
        'Kombi nosivosti 1,3 tone. Prevozim materijal i nameštaj i pomažem oko utovara i istovara.',
      area: 'Cela opština Obrenovac',
      phone: '060 000 044',
      contactMethods: ['PHONE_CALL'],
    },
  },
  {
    owner: 'electrician',
    day: 1,
    publish: false,
    data: {
      kind: 'PERSON',
      name: 'Goran, električar (demo)',
      assistanceTypes: ['CRAFT'],
      description:
        'Provera i popravka kućnih instalacija posle oštećenja, zamena utičnica i razvodne table.',
      area: 'Barič',
      phone: '060 000 045',
      contactMethods: ['PHONE_CALL', 'VIBER'],
    },
  },
];
