import {
  AppWindow,
  Bath,
  Blocks,
  BrickWall,
  ClipboardCheck,
  Construction,
  DoorOpen,
  Droplets,
  Frame,
  Grid2x2,
  Grid3x3,
  Hammer,
  HeartHandshake,
  House,
  Layers,
  Logs,
  Package,
  PaintRoller,
  PanelsTopLeft,
  PencilRuler,
  Recycle,
  SquareStack,
  Truck,
  Umbrella,
  Warehouse,
  Zap,
} from '@lucide/vue';
import type { CategoryRef, HelpGroup } from '@obnovimo/shared';

type Icon = typeof Package;

/** One icon for each category, the same wherever a need stands in a short list. */
const BY_CATEGORY: Record<string, Icon> = {
  'pvc-stolarija': AppWindow,
  'alu-stolarija': AppWindow,
  prozori: Grid2x2,
  vrata: DoorOpen,
  staklo: Frame,
  crep: Layers,
  'krovna-konstrukcija': House,
  'drvena-gradja': Logs,
  cement: Package,
  beton: Blocks,
  'cigla-i-blokovi': BrickWall,
  malter: Package,
  'gipsane-ploce': PanelsTopLeft,
  termoizolacija: SquareStack,
  hidroizolacija: Umbrella,
  fasada: Warehouse,
  'boje-i-premazi': PaintRoller,
  'elektroinstalacioni-materijal': Zap,
  'vodovodni-materijal': Droplets,
  'kanalizacioni-materijal': Bath,
  'keramicke-plocice': Grid3x3,
  'podne-obloge': Grid3x3,
  'zidarski-radovi': BrickWall,
  'montaza-prozora-i-vrata': Grid2x2,
  'staklorezacki-radovi': Frame,
  'krovopokrivacki-radovi': House,
  'elektricarski-radovi': Zap,
  'vodoinstalaterski-radovi': Droplets,
  'molerski-radovi': PaintRoller,
  'fasaderski-radovi': Warehouse,
  'keramicarski-radovi': Grid3x3,
  'podopolagacki-radovi': Grid3x3,
  'tesarski-radovi': Logs,
  'odvoz-otpada': Recycle,
  'procena-konstruktivnih-ostecenja': ClipboardCheck,
};

/** For everything else, also for categories that an administrator adds later. */
const BY_GROUP: Record<HelpGroup, Icon> = {
  MATERIAL: Package,
  CRAFT: Hammer,
  TRANSPORT: Truck,
  MACHINERY: Construction,
  EXPERT: PencilRuler,
  VOLUNTEER: HeartHandshake,
};

export function categoryIcon({ slug, group }: Pick<CategoryRef, 'slug' | 'group'>): Icon {
  return BY_CATEGORY[slug] ?? BY_GROUP[group];
}
