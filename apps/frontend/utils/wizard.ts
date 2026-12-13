import type { OwnerProject, SubmissionIssue } from '@obnovimo/shared';

/** The steps of the application, in order. The names are also the last part of their addresses. */
export const WIZARD_STEPS = [
  { name: 'kontakt', label: 'Kontakt' },
  { name: 'steta', label: 'Šteta' },
  { name: 'fotografije', label: 'Fotografije' },
  { name: 'materijal', label: 'Materijal' },
  { name: 'usluge', label: 'Usluge' },
  { name: 'pregled', label: 'Pregled' },
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number]['name'];

/** Where a problem found by the API can be fixed. The account has its own place on the last step. */
export const ISSUE_STEPS: Record<SubmissionIssue['step'], WizardStep> = {
  contact: 'kontakt',
  damage: 'steta',
  photos: 'fotografije',
  materials: 'materijal',
  services: 'usluge',
  account: 'pregled',
};

/** Where somebody who comes back after a break should continue. */
export function nextWizardStep({ status, submissionIssues, images }: OwnerProject): WizardStep {
  // An administrator asked for something, and the reason is written on the last step.
  if (status !== 'DRAFT') return 'pregled';
  const has = (step: SubmissionIssue['step']): boolean =>
    submissionIssues.some((issue) => issue.step === step);
  if (has('contact')) return 'kontakt';
  if (has('damage')) return 'steta';
  if (!has('materials')) return 'pregled';
  return images.length === 0 ? 'fotografije' : 'materijal';
}
