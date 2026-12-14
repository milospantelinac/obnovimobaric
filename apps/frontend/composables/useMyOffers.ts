/** The offers of whoever is signed in: listed on the overview, counted on the account's tab. */
export function useMyOffers() {
  const api = useApi();
  return useAsyncData('my-offers', () => api.offers.mine(1));
}
