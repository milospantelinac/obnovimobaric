import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import VisitChart from '~/components/visits/VisitChart.vue';
import { changeSince, clockInSerbia, countryName } from '~/utils/visits';

const day = (date: string, visits: number) => ({
  start: `2026-12-${date}T23:00:00.000Z`,
  visits,
  pageViews: visits * 2,
});

describe('the chart of visits', () => {
  it('draws a column only where there were visits, and lists everything in a table', () => {
    const wrapper = mount(VisitChart, {
      props: {
        label: 'Posete',
        summary: { step: 'day', timeline: [day('09', 3), day('10', 0), day('11', 12)] },
      },
    });
    expect(wrapper.findAll('svg path')).toHaveLength(2);
    expect(wrapper.get('svg').attributes('aria-label')).toBe(
      'Posete. Ukupno 15 poseta. Najviše: 12. decembra 2026., 12.',
    );
    expect(wrapper.findAll('tbody tr').map((row) => row.text())).toEqual([
      '10. decembra 2026.36',
      '11. decembra 2026.00',
      '12. decembra 2026.1224',
    ]);
  });

  it('has only whole numbers on its axis, also without any visits', () => {
    for (const visits of [0, 1, 3, 7, 49, 1234]) {
      const wrapper = mount(VisitChart, {
        props: { label: 'Posete', summary: { step: 'day', timeline: [day('09', visits)] } },
      });
      const ticks = wrapper.findAll('svg g text').map((tick) => tick.text());
      expect(ticks[0]).toBe('0');
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.length).toBeLessThan(8);
      expect(wrapper.html()).not.toContain('NaN');
      expect(Number(ticks.at(-1)?.replace('.', ''))).toBeGreaterThanOrEqual(visits);
    }
  });
});

describe('numbers next to the chart', () => {
  it('are compared only when there was something before', () => {
    expect(changeSince(150, 100)).toBe('+50%');
    expect(changeSince(90, 100)).toBe('−10%');
    expect(changeSince(100, 100)).toBe('0%');
    expect(changeSince(5, 0)).toBeUndefined();
    expect(changeSince(5, null)).toBeUndefined();
  });

  it('follow the clock in Serbia', () => {
    expect(clockInSerbia('2026-12-12T23:00:00.000Z')).toEqual({ day: 13, month: 12, hour: '00' });
  });

  it('name a country for people who cannot see the flag', () => {
    expect(countryName('RS')).toMatch(/Srbija|Serbia/);
    expect(countryName(null)).toBe('Nepoznata država');
    expect(countryName('!')).toBe('!');
  });
});
