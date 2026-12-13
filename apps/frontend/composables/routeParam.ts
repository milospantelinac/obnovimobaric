/** One part of the address, such as the slug in /projekti/[slug]. */
export function routeParam(name: string): string {
  const value = useRoute().params[name];
  return (Array.isArray(value) ? value[0] : value) ?? '';
}
