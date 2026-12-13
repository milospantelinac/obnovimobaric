import type { MeasurementUnit } from './enums.js';
import { MEASUREMENT_UNITS } from './enums.js';
import { formatNumber, pluralForm, type PluralForms } from './text.js';

interface UnitDefinition {
  /** As shown in a select list. */
  label: string;
  forms: PluralForms;
  /** Metric units are written with a symbol, which also avoids declining "2,5 kvadratnih metara". */
  symbol: string | null;
  allowsDecimals: boolean;
}

export const UNITS: Record<MeasurementUnit, UnitDefinition> = {
  PIECE: {
    label: 'Komad',
    forms: ['komad', 'komada', 'komada'],
    symbol: null,
    allowsDecimals: false,
  },
  METER: {
    label: 'Metar (m)',
    forms: ['metar', 'metra', 'metara'],
    symbol: 'm',
    allowsDecimals: true,
  },
  SQUARE_METER: {
    label: 'Kvadratni metar (m²)',
    forms: ['kvadratni metar', 'kvadratna metra', 'kvadratnih metara'],
    symbol: 'm²',
    allowsDecimals: true,
  },
  CUBIC_METER: {
    label: 'Kubni metar (m³)',
    forms: ['kubni metar', 'kubna metra', 'kubnih metara'],
    symbol: 'm³',
    allowsDecimals: true,
  },
  KILOGRAM: {
    label: 'Kilogram (kg)',
    forms: ['kilogram', 'kilograma', 'kilograma'],
    symbol: 'kg',
    allowsDecimals: true,
  },
  TON: { label: 'Tona (t)', forms: ['tona', 'tone', 'tona'], symbol: 't', allowsDecimals: true },
  BAG: {
    label: 'Džak',
    forms: ['džak', 'džaka', 'džakova'],
    symbol: null,
    allowsDecimals: false,
  },
  PALLET: {
    label: 'Paleta',
    forms: ['paleta', 'palete', 'paleta'],
    symbol: null,
    allowsDecimals: false,
  },
  LITER: {
    label: 'Litar (l)',
    forms: ['litar', 'litra', 'litara'],
    symbol: 'l',
    allowsDecimals: true,
  },
  SET: {
    label: 'Komplet',
    forms: ['komplet', 'kompleta', 'kompleta'],
    symbol: null,
    allowsDecimals: false,
  },
};

export const INTEGER_UNITS = MEASUREMENT_UNITS.filter((unit) => !UNITS[unit].allowsDecimals);

export const MAX_QUANTITY = 1_000_000;
export const QUANTITY_DECIMALS = 3;

/** "4 komada", "120 džakova", "240 m²" */
export function formatQuantity(quantity: number, unit: MeasurementUnit): string {
  return `${formatNumber(quantity, QUANTITY_DECIMALS)} ${unitName(quantity, unit)}`;
}

export function unitName(quantity: number, unit: MeasurementUnit): string {
  const definition = UNITS[unit];
  return definition.symbol ?? pluralForm(quantity, definition.forms);
}

/** "4 komada" in full words, for screen readers: "240 kvadratnih metara". */
export function spellQuantity(quantity: number, unit: MeasurementUnit): string {
  return `${formatNumber(quantity, QUANTITY_DECIMALS)} ${pluralForm(quantity, UNITS[unit].forms)}`;
}

/**
 * Reads what a person typed: "2,5", "1.250", "1.250,5", "2.5", "1 000".
 * A single dot followed by exactly three digits is a thousands separator, as in Serbian writing.
 * Returns null when the text is not a number.
 */
export function parseQuantity(input: string): number | null {
  const compact = input.trim().replace(/[\s\u00a0]/g, '');
  if (compact === '') return null;

  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(compact)) {
    normalized = compact.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+(,\d+)?$/.test(compact)) {
    normalized = compact.replace(',', '.');
  } else if (/^\d+\.\d+$/.test(compact)) {
    normalized = compact;
  } else {
    return null;
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function hasAtMostDecimals(value: number, decimals: number): boolean {
  return Math.abs(value - Number(value.toFixed(decimals))) < 1e-9;
}

/** Returns a message in Serbian, or null when the quantity is fine for this unit. */
export function quantityProblem(quantity: number, unit: MeasurementUnit): string | null {
  if (!Number.isFinite(quantity) || quantity <= 0) return 'Količina mora biti veća od nule.';
  if (quantity > MAX_QUANTITY)
    return `Količina ne može biti veća od ${formatNumber(MAX_QUANTITY)}.`;
  if (!UNITS[unit].allowsDecimals && !Number.isInteger(quantity)) {
    return `Za jedinicu „${UNITS[unit].label.toLowerCase()}” unesite ceo broj.`;
  }
  if (!hasAtMostDecimals(quantity, QUANTITY_DECIMALS)) {
    return `Količina može imati najviše ${QUANTITY_DECIMALS} decimale.`;
  }
  return null;
}
