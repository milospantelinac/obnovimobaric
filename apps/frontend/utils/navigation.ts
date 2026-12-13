export const MAIN_NAVIGATION = [
  { label: 'Početna', to: '/' },
  { label: 'Projekti obnove', to: '/projekti' },
  { label: 'Potreban materijal', to: '/materijal' },
  { label: 'Potrebne usluge', to: '/usluge' },
  { label: 'Ko nudi pomoć', to: '/ko-nudi-pomoc' },
  { label: 'Kako pomoći?', to: '/kako-pomoci' },
  { label: 'O inicijativi', to: '/o-inicijativi' },
] as const;

export const FOOTER_NAVIGATION = [
  {
    title: 'Pomoć',
    links: [
      { label: 'Projekti obnove', to: '/projekti' },
      { label: 'Potreban materijal', to: '/materijal' },
      { label: 'Potrebne usluge', to: '/usluge' },
      { label: 'Ko nudi pomoć', to: '/ko-nudi-pomoc' },
      { label: 'Kako pomoći?', to: '/kako-pomoci' },
      { label: 'Prijavi štetu', to: '/prijavi-stetu' },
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
