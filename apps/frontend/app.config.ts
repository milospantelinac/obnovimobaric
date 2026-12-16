/**
 * Everything that makes this site "Obnovimo Barič". To use the platform somewhere else, change this
 * file, the settlements in the database, `public/site.webmanifest` and the images next to it (made by
 * `build/images.mjs`).
 */
export default defineAppConfig({
  initiative: {
    name: 'Obnovimo Barič',
    eyebrow: 'Inicijativa za obnovu Bariča',
    headline: 'Zajedno vraćamo ljudima njihov dom.',
    /** Serbian declines the names of places, so each form that a sentence needs is written out. */
    place: {
      nominative: 'Barič',
      genitive: 'Bariča',
      locative: 'Bariču',
    },
  },

  /**
   * Drafts until a lawyer has read them. After the review, set the date (for example "2027-01-15")
   * and the notice on those pages disappears.
   */
  legalTexts: {
    reviewedAt: null as string | null,
    updatedAt: '2026-12-13',
  },

  /**
   * Official accounts for money, shown above the footer links. Add one only after reading about it
   * on the owner's own site, never from a message or the news. `logo` is a file in `public/`, shown
   * as it came from the owner. It needs their permission: the red cross emblem is protected by law.
   * `onDark` is for a logo with white lettering. The Treasury's logo carries the coat of arms, which
   * by law needs the state's permission as well.
   */
  officialDonations: [
    {
      name: 'Uprava za trezor',
      text: 'Namenski račun države za pomoć građanima Bariča, dinarski i devizni za uplate iz inostranstva.',
      site: 'mfin.gov.rs',
      url: 'https://www.mfin.gov.rs/sr/aktivnosti-1/drava-otvorila-namenski-raun-za-pomo-graanima-baria-1',
      logo: { src: '/partners/uprava-za-trezor.png', width: 640, height: 209, onDark: true },
    },
    {
      name: 'Crveni krst Srbije',
      text: 'Namenski račun za pomoć građanima pogođenim eksplozijama u Bariču.',
      site: 'redcross.org.rs',
      url: 'https://www.redcross.org.rs/%D0%B2%D0%B5%D1%81%D1%82%D0%B8/%D0%BE%D1%82%D0%B2%D0%BE%D1%80%D0%B5%D0%BD-%D0%BD%D0%B0%D0%BC%D0%B5%D0%BD%D1%81%D0%BA%D0%B8-%D1%80%D0%B0%D1%87%D1%83%D0%BD-%D0%B7%D0%B0-%D0%BF%D0%BE%D0%BC%D0%BE%D1%9B-%D0%B3%D1%80%D0%B0%D1%92%D0%B0%D0%BD%D0%B8%D0%BC%D0%B0-%D0%BF%D0%BE%D0%B3%D0%BE%D1%92%D0%B5%D0%BD%D0%B8%D0%BC-%D0%B5%D0%BA%D1%81%D0%BF%D0%BB%D0%BE%D0%B7%D0%B8%D1%98%D0%B0%D0%BC%D0%B0-%D1%83-%D0%B1%D0%B0%D1%80%D0%B8%D1%87%D1%83',
      logo: { src: '/partners/crveni-krst-srbije.png', width: 648, height: 172, onDark: false },
    },
    {
      name: 'Srbi za Srbe',
      text: 'Humanitarna organizacija prikuplja pomoć za porodice u Bariču i okolini. Pri uplati navedite namenu „Za Barič“.',
      site: 'srbizasrbe.org',
      url: 'https://www.srbizasrbe.org/za-baric-srbi-za-srbe-pokrecu-akciju-pomoci/',
      logo: { src: '/partners/srbi-za-srbe.png', width: 430, height: 65, onDark: true },
    },
  ],
});
