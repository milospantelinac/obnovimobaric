export const MAIN_NAVIGATION: readonly {
  label: string;
  to: string;
  /** Other pages that belong here. NeedsTabs leads to them. */
  also?: readonly string[];
}[] = [
  { label: 'Početna', to: '/' },
  { label: 'Šta je potrebno', to: '/projekti', also: ['/materijal', '/usluge'] },
  { label: 'Ko nudi pomoć', to: '/ko-nudi-pomoc' },
  { label: 'Kako pomoći?', to: '/kako-pomoci' },
  { label: 'O inicijativi', to: '/o-inicijativi' },
];

export const FOOTER_NAVIGATION = [
  {
    title: 'Pomoć',
    links: [
      { label: 'Projekti obnove', to: '/projekti' },
      { label: 'Potreban materijal', to: '/materijal' },
      { label: 'Potrebne usluge', to: '/usluge' },
      { label: 'Ko nudi pomoć', to: '/ko-nudi-pomoc' },
      { label: 'Kako pomoći?', to: '/kako-pomoci' },
      { label: 'Spisak za firme', to: '/spisak-za-firme' },
      { label: 'Prijavi štetu', to: '/prijavi-stetu' },
      { label: 'Zvanična prijava opštini', to: '/prijava-opstini' },
    ],
  },
  {
    title: 'Inicijativa',
    links: [
      { label: 'O inicijativi', to: '/o-inicijativi' },
      { label: 'Transparentnost', to: '/transparentnost' },
      { label: 'Organizacije koje pomažu', to: '/organizacije' },
    ],
  },
  {
    title: 'Sigurnost i pravila',
    links: [
      { label: 'Bezbednost', to: '/bezbednost' },
      { label: 'Prijavi zloupotrebu', to: '/prijava-zloupotrebe' },
      { label: 'Politika privatnosti', to: '/politika-privatnosti' },
      { label: 'Uslovi korišćenja', to: '/uslovi-koriscenja' },
    ],
  },
] as const;
