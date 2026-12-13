/**
 * Where to continue after signing in. Only a path on this site is accepted, otherwise a link such as
 * "/prijava?nastavi=https://…" could send people to somebody else's page.
 */
export function safeReturnPath(value: unknown, fallback = '/nalog'): string {
  if (typeof value !== 'string') return fallback;
  // Browsers drop control characters, which would turn "/<tab>/example.org" into another site.
  if (!/^\/[^/\\]/.test(value) || /\p{Cc}/u.test(value)) return fallback;
  return value;
}

export function isWithin(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`);
}

/** Pages that exist only for somebody who is signed in. The same list is in nuxt.config.ts. */
export function isPrivatePath(path: string): boolean {
  return isWithin(path, '/nalog') || isWithin(path, '/admin') || /^\/prijavi-stetu\/./.test(path);
}

export function firstQueryValue(value: unknown): string {
  const first: unknown = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' ? first : '';
}
