import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import HomeStatistics from '~/components/home/HomeStatistics.vue';
import HomeWaysToHelp from '~/components/home/HomeWaysToHelp.vue';
import NeedsTabs from '~/components/requirement/NeedsTabs.vue';
import { accessibilityProblems } from './support/accessibility';
import { route } from './support/nuxt';

const addresses = (wrapper: ReturnType<typeof mount>): (string | undefined)[] =>
  wrapper.findAll('a').map((link) => link.attributes('href'));

describe('the ways to help on the home page', () => {
  it('lead to the three lists and say how much is missing', async () => {
    const wrapper = mount(HomeWaysToHelp, {
      props: { families: 2, materials: 48, services: 21 },
      attachTo: document.body,
    });
    expect(addresses(wrapper)).toEqual([
      '/projekti',
      '/materijal',
      '/usluge?group=transport,machinery',
      '/usluge?group=expert,volunteer',
      '/usluge',
    ]);
    expect(wrapper.text()).toContain('2 porodice čekaju pomoć');
    expect(wrapper.text()).toContain('48 stavki nedostaje');
    expect(wrapper.text()).toContain('21 posao čeka');
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });

  it('say nothing about numbers that are zero or unknown', () => {
    expect(mount(HomeWaysToHelp, { props: { families: 0 } }).text()).not.toMatch(/\d/);
  });
});

describe('the statistics on the home page', () => {
  const figures = {
    publishedProjects: 0,
    activeMaterialRequirements: 0,
    activeServiceRequirements: 0,
    confirmedMaterialDonations: 0,
    completedProjects: 0,
  };
  const show = (changes: Partial<typeof figures>) =>
    mount(HomeStatistics, { props: { statistics: { ...figures, ...changes } } });

  it('explain an empty site, and appear again once something has been done', () => {
    expect(show({}).text()).toContain('Još nema objavljenih projekata');
    expect(show({ publishedProjects: 3 }).find('section').exists()).toBe(false);
    expect(show({ publishedProjects: 3, confirmedMaterialDonations: 5 }).text()).toContain('5');
  });
});

describe('the tabs above the lists', () => {
  it('mark the open list and keep only the filters that all of them have', async () => {
    route.path = '/materijal';
    route.query = { q: 'crep', priority: 'urgent', condition: 'new_only', page: '3' };
    const wrapper = mount(NeedsTabs, { attachTo: document.body });
    expect(addresses(wrapper)).toEqual([
      '/projekti?q=crep&priority=urgent',
      '/materijal?q=crep&priority=urgent',
      '/usluge?q=crep&priority=urgent',
    ]);
    expect(wrapper.get('[aria-current="page"]').text()).toBe('Materijal');
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });
});
