/**
 * On a slow connection people see a form, and start to fill it in, before the scripts arrive. Vue
 * would then write the values from the server over everything they typed, so this reads it first.
 */
export function keepEarlyInput(values: object, find: (name: string) => Element | null): void {
  if (import.meta.server || !useNuxtApp().isHydrating) return;
  const target = values as Record<string, unknown>;
  for (const [name, value] of Object.entries(target)) {
    const typed = readField(find(name), value);
    if (typed !== undefined) target[name] = typed;
  }
}

/** The value keeps the type that the form works with. Anything else is left alone. */
function readField(field: Element | null, current: unknown): unknown {
  if (field instanceof HTMLFieldSetElement) return readChoices(field, current);
  if (field instanceof HTMLInputElement && ['checkbox', 'radio'].includes(field.type)) {
    return typeof current === 'boolean'
      ? field.checked
      : readChoices(field.closest('fieldset'), current);
  }
  const isText =
    field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement ||
    field instanceof HTMLSelectElement;
  return isText && typeof current === 'string' ? field.value : undefined;
}

/** One of several answers, or a group of checkboxes: a list in a form, "a,b" among the filters. */
function readChoices(group: Element | null, current: unknown): unknown {
  const inputs = [...(group?.querySelectorAll<HTMLInputElement>('input') ?? [])];
  const chosen = inputs.filter(({ checked }) => checked).map(({ value }) => value);
  if (inputs[0]?.type === 'radio') return chosen[0];
  return Array.isArray(current) ? chosen : chosen.join(',');
}
