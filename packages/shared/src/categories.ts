import type { HelpGroup, MeasurementUnit, RequirementType } from './enums.js';

export interface ReferenceCategory {
  slug: string;
  name: string;
  type: RequirementType;
  group: HelpGroup;
  defaultUnit?: MeasurementUnit;
  /** Work that unqualified volunteers must not do. Shown next to every such need. */
  safetyNote?: string;
}

const HEIGHT_NOTE =
  'Rad na visini obavljaju samo iskusni majstori sa odgovarajućom opremom i osiguranjem.';
const STRUCTURE_NOTE =
  'Radove na konstrukciji izvode kvalifikovani majstori, po proceni građevinskog inženjera.';

/**
 * Starting set of categories. Administrators can add, rename and hide them later; the reference data
 * command only inserts what is missing and never overwrites their changes.
 */
export const REFERENCE_CATEGORIES: readonly ReferenceCategory[] = [
  // Materials
  material('pvc-stolarija', 'PVC stolarija', 'PIECE'),
  material('alu-stolarija', 'ALU stolarija', 'PIECE'),
  material('prozori', 'Prozori', 'PIECE'),
  material('vrata', 'Vrata', 'PIECE'),
  material('staklo', 'Staklo', 'SQUARE_METER'),
  material('crep', 'Crep', 'PIECE'),
  material('krovna-konstrukcija', 'Krovna konstrukcija', 'CUBIC_METER'),
  material('drvena-gradja', 'Drvena građa', 'CUBIC_METER'),
  material('cement', 'Cement', 'BAG'),
  material('beton', 'Beton', 'CUBIC_METER'),
  material('cigla-i-blokovi', 'Cigla i blokovi', 'PIECE'),
  material('malter', 'Malter', 'BAG'),
  material('gipsane-ploce', 'Gipsane ploče', 'SQUARE_METER'),
  material('termoizolacija', 'Termoizolacija', 'SQUARE_METER'),
  material('hidroizolacija', 'Hidroizolacija', 'SQUARE_METER'),
  material('fasada', 'Fasada', 'SQUARE_METER'),
  material('boje-i-premazi', 'Boje i premazi', 'LITER'),
  material('elektroinstalacioni-materijal', 'Elektroinstalacioni materijal', 'SET'),
  material('vodovodni-materijal', 'Vodovodni materijal', 'SET'),
  material('kanalizacioni-materijal', 'Kanalizacioni materijal', 'SET'),
  material('keramicke-plocice', 'Keramičke pločice', 'SQUARE_METER'),
  material('podne-obloge', 'Podne obloge', 'SQUARE_METER'),
  material('ostali-materijal', 'Ostali građevinski materijal', 'PIECE'),

  // Services
  service('zidarski-radovi', 'Zidarski radovi', 'CRAFT', STRUCTURE_NOTE),
  service('stolarski-radovi', 'Stolarski radovi', 'CRAFT'),
  service('montaza-prozora-i-vrata', 'Montaža prozora i vrata', 'CRAFT'),
  service('staklorezacki-radovi', 'Staklorezački radovi', 'CRAFT'),
  service('krovopokrivacki-radovi', 'Krovopokrivački radovi', 'CRAFT', HEIGHT_NOTE),
  service('limarski-radovi', 'Limarski radovi', 'CRAFT', HEIGHT_NOTE),
  service(
    'elektricarski-radovi',
    'Električarski radovi',
    'CRAFT',
    'Radove na električnim instalacijama izvodi isključivo kvalifikovan električar.',
  ),
  service(
    'vodoinstalaterski-radovi',
    'Vodoinstalaterski radovi',
    'CRAFT',
    'Radove na gasnim instalacijama i kotlovima izvode isključivo ovlašćena lica.',
  ),
  service('molerski-radovi', 'Molerski radovi', 'CRAFT'),
  service('fasaderski-radovi', 'Fasaderski radovi', 'CRAFT', HEIGHT_NOTE),
  service('keramicarski-radovi', 'Keramičarski radovi', 'CRAFT'),
  service('podopolagacki-radovi', 'Podopolagački radovi', 'CRAFT'),
  service('tesarski-radovi', 'Tesarski radovi', 'CRAFT', STRUCTURE_NOTE),
  service(
    'gradjevinska-mehanizacija',
    'Građevinska mehanizacija',
    'MACHINERY',
    'Mašinama rukuju samo obučena lica sa odgovarajućom dozvolom.',
  ),
  service('transport-materijala', 'Transport građevinskog materijala', 'TRANSPORT'),
  service('odvoz-otpada', 'Odvoz građevinskog otpada', 'TRANSPORT'),
  service('gradjevinski-inzenjeri', 'Građevinski inženjeri', 'EXPERT'),
  service(
    'procena-konstruktivnih-ostecenja',
    'Procena konstruktivnih oštećenja',
    'EXPERT',
    'Procenu obavlja građevinski inženjer sa odgovarajućom licencom. Platforma ne izdaje potvrde o bezbednosti objekata.',
  ),
  service('arhitektonske-usluge', 'Arhitektonske usluge', 'EXPERT'),
  service(
    'bezbedno-rasciscavanje',
    'Bezbedno raščišćavanje',
    'VOLUNTEER',
    'Raščišćavanje počinje tek kada nadležne službe ili inženjer potvrde da je pristup bezbedan. Obavezni su rukavice, čvrsta obuća i zaštitna maska.',
  ),
  service('ostale-usluge', 'Ostale usluge', 'CRAFT'),
];

function material(slug: string, name: string, defaultUnit: MeasurementUnit): ReferenceCategory {
  return { slug, name, type: 'MATERIAL', group: 'MATERIAL', defaultUnit };
}

function service(
  slug: string,
  name: string,
  group: HelpGroup,
  safetyNote?: string,
): ReferenceCategory {
  return { slug, name, type: 'SERVICE', group, ...(safetyNote ? { safetyNote } : {}) };
}
