import {
  formatNumber,
  type MeasurementUnit,
  normalizeForSearch,
  type ProjectCard,
  type ProjectLocation,
  type RequirementType,
} from '@obnovimo/shared';
import { remainingText } from './needs';
import { joinWords, lowerFirst } from './text';

/**
 * What the family got as a suggestion and left as it was, with the usual ways of typing it. It is the
 * same on most cards, so it helps nobody to choose. A title that names a part of the house, such as
 * "Pomoć u obnovi stana i krova", isn't one of these.
 */
const SUGGESTED_TITLE = /^pomoc u obnovi( porodic\w*)?( (kuce|stana|doma|objekta))?( u [a-z]+)?$/;

/** What is being rebuilt. Several categories belong to the same work. */
const WORK: Record<string, string> = {
  crep: 'Sanacija krova',
  'krovna-konstrukcija': 'Sanacija krova',
  'krovopokrivacki-radovi': 'Sanacija krova',
  'pvc-stolarija': 'Zamena stolarije',
  'alu-stolarija': 'Zamena stolarije',
  prozori: 'Zamena stolarije',
  vrata: 'Zamena stolarije',
  'montaza-prozora-i-vrata': 'Zamena stolarije',
  staklo: 'Zamena stakla',
  'staklorezacki-radovi': 'Zamena stakla',
  'gipsane-ploce': 'Gipsarski radovi',
  fasada: 'Sanacija fasade',
  'fasaderski-radovi': 'Sanacija fasade',
  'boje-i-premazi': 'Molerski radovi',
  'molerski-radovi': 'Molerski radovi',
  'cigla-i-blokovi': 'Zidarski radovi',
  'zidarski-radovi': 'Zidarski radovi',
  'elektroinstalacioni-materijal': 'Obnova elektroinstalacija',
  'elektricarski-radovi': 'Obnova elektroinstalacija',
  'vodovodni-materijal': 'Obnova vodoinstalacija',
  'vodoinstalaterski-radovi': 'Obnova vodoinstalacija',
  'podne-obloge': 'Obnova podova',
  'podopolagacki-radovi': 'Obnova podova',
  'keramicke-plocice': 'Keramičarski radovi',
  'keramicarski-radovi': 'Keramičarski radovi',
  'odvoz-otpada': 'Odvoz šuta',
};

/** More than this would no longer fit on a card, and leaving some out would be wrong. */
const MOST_WORKS = 2;

/**
 * The title on a card. The family's own words always stay, except for the suggested title: there the
 * card says what is needed, but only if every single need is of a known kind. Anything less certain
 * keeps the original. The page of the project and its address never change.
 */
export function cardTitle(project: Pick<ProjectCard, 'title' | 'outstandingCategories'>): string {
  const { title, outstandingCategories: categories } = project;
  if (!SUGGESTED_TITLE.test(normalizeForSearch(title))) return title;

  const works = new Set<string>();
  for (const category of categories) {
    const work = WORK[category];
    if (work === undefined) return title;
    works.add(work);
  }
  if (works.size === 0 || works.size > MOST_WORKS) return title;
  return joinWords([...works].map((work, index) => (index === 0 ? work : lowerFirst(work))));
}

/**
 * "Barič, blizu škole". Many families write the name of the place once more ("Barič, Kolonija"), also
 * without the accent, and it shouldn't stand there twice.
 */
export function cardLocation({ settlement, area }: ProjectLocation): string {
  const rest = area?.trim() ?? '';
  if (rest === '') return settlement;

  const isName = (text: string): boolean =>
    normalizeForSearch(text) === normalizeForSearch(settlement);
  const isEdge = (character: string | undefined): boolean =>
    character === undefined || /[\s,.;:()–-]/.test(character);

  const { length } = settlement;
  if (isName(rest.slice(0, length)) && isEdge(rest[length])) {
    return settlement + rest.slice(length).replace(/[\s,.;:–-]+$/, '');
  }
  if (isName(rest.slice(-length)) && isEdge(rest[rest.length - length - 1])) {
    return `${settlement}, ${rest.slice(0, -length).replace(/[\s,.;:–-]+$/, '')}`;
  }
  return `${settlement}, ${rest}`;
}

/** "26 kom." instead of "26 komada", which leaves more room for the name. */
export function cardQuantity(need: {
  type: RequirementType;
  remainingQuantity: number | null;
  unit: MeasurementUnit | null;
}): string | null {
  const text = remainingText(need);
  if (text === null || need.remainingQuantity === null || need.unit !== 'PIECE') return text;
  return `${formatNumber(need.remainingQuantity)} kom.`;
}
