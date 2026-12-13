import axe from 'axe-core';

/**
 * Problems that axe finds in a part of a page, as readable text. Colours are left to
 * contrast.spec.ts and to the tests in a real browser, because nothing is drawn here.
 */
export async function accessibilityProblems(element: Element): Promise<string[]> {
  const { violations } = await axe.run(element, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' ')}`);
}
