import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PriorityTag from '~/components/project/PriorityTag.vue';
import ProjectArrived from '~/components/project/ProjectArrived.vue';
import ProjectCard from '~/components/project/ProjectCard.vue';
import NeedsProgress from '~/components/requirement/NeedsProgress.vue';
import RequirementItem from '~/components/requirement/RequirementItem.vue';
import UiMeasure from '~/components/ui/UiMeasure.vue';
import { progressLines } from '~/utils/needs';
import { accessibilityProblems } from './support/accessibility';
import { project, requirement } from './support/fixtures';

const item = (need = requirement()) =>
  mount(RequirementItem, {
    props: { requirement: need, images: [] },
    attachTo: document.body,
  });
const words = (text: string): string => text.replace(/\s+/g, ' ').trim();

describe('what a family needs', () => {
  it('shows only what the family has confirmed as received', () => {
    const wrapper = item();
    expect(words(wrapper.get('dl').text())).toBe('Potvrđeno:300 komadaJoš potrebno:900 komada');
    expect(words(wrapper.text())).toContain('Ukupno: 1.200 komada');
    expect(wrapper.text()).toContain('25%');
    const offer = wrapper.get('button');
    // Without the name, a screen reader would list many equal buttons.
    expect(words(offer.text())).toBe('Mogu da pomognem: Crep za krov');
  });

  it('asks for nothing more when everything has arrived', () => {
    const wrapper = item(
      requirement({
        status: 'FULFILLED',
        priority: 'URGENT',
        confirmedQuantity: 1200,
        remainingQuantity: 0,
        safetyNote: 'Radove na krovu obavljaju samo kvalifikovani majstori.',
      }),
    );
    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Još potrebno');
    expect(wrapper.text()).not.toContain('Hitno');
    expect(wrapper.text()).not.toContain('kvalifikovani majstori');
  });

  it('names the category only if the family chose a name of its own', () => {
    const category = (title: string): string[] =>
      item(requirement({ title }))
        .findAll('p')
        .map((paragraph) => words(paragraph.text()))
        .filter((text) => text === 'Crep');
    expect(category('Crep za krov')).toEqual(['Crep']);
    expect(category('Crep')).toEqual([]);
  });

  it('invents no quantity for a service, and shows who may do the work', () => {
    const wrapper = item(
      requirement({
        type: 'SERVICE',
        title: 'Popravka krova',
        status: 'OPEN',
        unit: null,
        requiredQuantity: null,
        confirmedQuantity: 0,
        remainingQuantity: null,
        material: null,
        service: {
          estimatedScope: '80 m²',
          estimatedDuration: null,
          workersNeeded: 2,
          requiredQualifications: 'Krovopokrivač sa iskustvom',
          safetyRestrictions: null,
        },
        safetyNote: 'Rad na visini.',
      }),
    );
    expect(wrapper.text()).not.toContain('Potvrđeno');
    expect(words(wrapper.get('dl').text())).toBe(
      'Obim posla80 m²Potrebno ljudi2Potrebna stručnostKrovopokrivač sa iskustvom',
    );
    expect(wrapper.text()).toContain('Rad na visini.');
  });

  it('is only a list of what arrived once the house is finished', async () => {
    const wrapper = mount(
      {
        components: { ProjectArrived },
        data: () => ({
          needs: [
            requirement({ status: 'PARTIALLY_FULFILLED', confirmedQuantity: 300 }),
            requirement({
              id: 'krov',
              type: 'SERVICE',
              title: 'Popravka krova',
              status: 'FULFILLED',
              unit: null,
              requiredQuantity: null,
              confirmedQuantity: 0,
              remainingQuantity: null,
            }),
          ],
        }),
        template: '<main><h1>Projekat</h1><ProjectArrived :requirements="needs" /></main>',
      },
      { attachTo: document.body },
    );
    expect(wrapper.findAll('li').map((row) => words(row.text()))).toEqual([
      'Crep za krov300 komada',
      'Popravka krova',
    ]);
    expect(wrapper.text()).not.toMatch(/potrebno|1\.200|900/);
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });
});

describe('priority', () => {
  it('is written in words, and only when it stands out', () => {
    const label = (priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT') =>
      mount(PriorityTag, { props: { priority } }).text();
    expect([label('LOW'), label('NORMAL'), label('HIGH'), label('URGENT')]).toEqual([
      '',
      '',
      'Važno',
      'Hitno',
    ]);
  });
});

describe('progress', () => {
  it('counts needs, and leaves out a kind of help that nobody needs', () => {
    expect(
      progressLines({
        materials: { total: 4, fulfilled: 1, partial: 1 },
        services: { total: 0, fulfilled: 0, partial: 0 },
      }).map(({ label, text }) => `${label}: ${text}`),
    ).toEqual(['Materijal: obezbeđeno 1 od 4 stavke, delimično 1']);
  });

  it('is drawn in the right proportions, next to the same numbers in words', () => {
    const draw = (props: { done: number; partial?: number; total: number }) => {
      const measure = mount(UiMeasure, { props });
      expect(measure.attributes('aria-hidden')).toBe('true');
      return {
        boxes: measure.findAll('svg').length,
        full: measure.findAll('rect').map((rect) => rect.attributes('width')),
      };
    };
    // One box for each piece: one has arrived, one is started, two are empty.
    expect(draw({ done: 1, partial: 1, total: 4 })).toEqual({ boxes: 4, full: ['100%', '50%'] });
    expect(draw({ done: 2.5, total: 4 })).toEqual({ boxes: 4, full: ['100%', '100%', '50%'] });
    // Too many to be told apart, so it is one bar.
    expect(draw({ done: 300, total: 1200 })).toEqual({ boxes: 1, full: ['25%'] });
  });

  it('explains every kind of box that is in the drawing, and no other', async () => {
    const progress = {
      materials: { total: 4, fulfilled: 1, partial: 1 },
      services: { total: 2, fulfilled: 0, partial: 0 },
    };
    const wrapper = mount(
      {
        components: { NeedsProgress },
        data: () => ({ progress }),
        template: '<main><h1>Projekat</h1><NeedsProgress :progress="progress" /></main>',
      },
      { attachTo: document.body },
    );
    expect(words(wrapper.text())).toMatch(
      /^Projekat ?Materijal ?obezbeđeno 1 od 4 ?obezbeđeno 1 ?delimično 1 ?nedostaje 2 ?Radovi ?završeno 0 od 2 ?nije započeto 2$/,
    );
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });

  it('never goes over the edge, also with wrong numbers', () => {
    for (const [done, total] of [
      [5, 4],
      [-1, 4],
      [1, 0],
    ] as const) {
      const measure = mount(UiMeasure, { props: { done, total } });
      expect(measure.findAll('svg').length).toBeGreaterThan(0);
      for (const rect of measure.findAll('rect')) {
        const width = Number.parseFloat(rect.attributes('width') ?? '');
        expect(width).toBeGreaterThan(0);
        expect(width).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe('the card of a project', () => {
  const card = (changes: Parameters<typeof project>[0] = {}) => {
    const { description: summary, ...rest } = project(changes);
    const need = requirement();
    return mount(
      {
        components: { ProjectCard },
        data: () => ({
          project: { ...rest, summary, topNeeds: rest.status === 'COMPLETED' ? [] : [need] },
        }),
        template: '<main><h1>Projekti</h1><h2>Novi</h2><ProjectCard :project="project" /></main>',
      },
      { attachTo: document.body },
    );
  };

  it('says what is needed, how far it is, and where it leads', async () => {
    const wrapper = card();
    expect(wrapper.get('a').attributes('href')).toBe('/projekti/obnova-krova-ab12c');
    const text = words(wrapper.get('article').text());
    expect(text).toContain('Barič, blizu škole');
    expect(text).toContain('Crep za krov');
    expect(text).toContain('900 komada');
    expect(text).toContain('i još 2 potrebe');
    // A drawing stands in for the photograph, and says so.
    expect(text).toContain('Ilustracija. Porodica nije dodala fotografiju.');
    expect(wrapper.get('img').attributes('src')).toMatch(/^\/illustrations\/kuca-\d\.svg$/);
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });

  it('asks for nothing after the work is finished', () => {
    const finished = card({
      status: 'COMPLETED',
      priority: 'URGENT',
      outstandingCount: 0,
      progress: {
        materials: { total: 2, fulfilled: 1, partial: 1 },
        services: { total: 1, fulfilled: 1, partial: 0 },
      },
    });
    const text = words(finished.get('article').text());
    expect(text).toContain('ObezbeđenoMaterijal2 stavkeRadovi1 usluga');
    expect(text).not.toMatch(/Hitno|potrebno|delimično|2 od/);
    expect(finished.get('img').attributes('src')).toBe('/illustrations/obnovljena.svg');
    expect(card({ priority: 'URGENT' }).text()).toContain('Hitno');
  });
});
