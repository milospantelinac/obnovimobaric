import {
  type DirectoryRequirement,
  formatQuantity,
  MATERIAL_CONDITION_LABELS,
  PRIORITY_LABELS,
  UNITS,
} from '@obnovimo/shared';
import { type Cell, type Sheet, writeXlsx } from './xlsx.js';

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Only what the site shows to everybody. Families are reached through the page of their project. */
export function needsWorkbook(needs: DirectoryRequirement[], siteUrl: string): Buffer {
  const materials = needs.filter(({ type }) => type === 'MATERIAL');
  const services = needs.filter(({ type }) => type === 'SERVICE');
  const place = ({ project }: DirectoryRequirement): Cell[] => [
    [project.location.settlement, project.location.area].filter(Boolean).join(', '),
    project.title,
  ];
  const link = ({ id, project }: DirectoryRequirement): string =>
    `${siteUrl}/projekti/${project.slug}#potreba-${id}`;

  const sheets: Sheet[] = [
    {
      name: 'Materijal',
      widths: [24, 32, 12, 14, 24, 44, 20, 12, 22, 28, 34, 60],
      rows: [
        [
          ...['Vrsta', 'Šta je potrebno', 'Još treba', 'Jedinica', 'Dimenzije', 'Opis', 'Stanje'],
          ...['Prioritet', 'Dogovoreno', 'Mesto', 'Projekat', 'Link'],
        ],
        ...materials.map((need) => [
          need.category.name,
          need.title,
          need.remainingQuantity,
          need.unit ? UNITS[need.unit].label : null,
          need.material?.dimensions ?? null,
          [need.material?.specifications, need.description].filter(Boolean).join('\n'),
          need.material ? MATERIAL_CONDITION_LABELS[need.material.condition] : null,
          PRIORITY_LABELS[need.priority],
          arrangedText(need),
          ...place(need),
          link(need),
        ]),
      ],
    },
    {
      name: 'Usluge',
      widths: [28, 32, 34, 44, 12, 16, 28, 34, 60],
      rows: [
        [
          ...['Vrsta', 'Šta je potrebno', 'Obim posla', 'Opis', 'Prioritet', 'Dogovoreno'],
          ...['Mesto', 'Projekat', 'Link'],
        ],
        ...services.map((need) => [
          need.category.name,
          need.title,
          need.service?.estimatedScope ?? null,
          need.description,
          PRIORITY_LABELS[need.priority],
          arrangedText(need),
          ...place(need),
          link(need),
        ]),
      ],
    },
  ];
  return writeXlsx(sheets);
}

function arrangedText({ arrangement, arrangedQuantity, unit }: DirectoryRequirement): string {
  if (arrangement === 'NONE') return 'ne';
  if (arrangement === 'FULL') return 'da';
  return arrangedQuantity !== null && unit
    ? `delimično, ${formatQuantity(arrangedQuantity, unit)}`
    : 'delimično';
}
