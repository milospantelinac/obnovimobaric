import type { CaptchaChallenge } from '@obnovimo/shared';
import { ofetch } from 'ofetch';
import { ref } from 'vue';

export type CaptchaState = 'idle' | 'working' | 'done' | 'failed';

/** A solution is valid for ten minutes. Older ones are replaced before the API refuses them. */
const FRESH_MS = 8 * 60_000;
/** After so many attempts the page gets a chance to react to the person. */
const BATCH = 500;

/** What the forms show. Changes only in the browser. */
export const captchaState = ref<CaptchaState>('idle');

interface Solution {
  proof: Promise<string>;
  startedAt: number;
}
let prepared: Solution | null = null;

/** Starts working as soon as somebody touches a form, so that sending it doesn't have to wait. */
export function prepareCaptcha(): void {
  if (prepared && Date.now() - prepared.startedAt < FRESH_MS) return;
  const solution: Solution = { proof: requestAndSolve(), startedAt: Date.now() };
  prepared = solution;
  captchaState.value = 'working';
  solution.proof.then(
    () => {
      captchaState.value = 'done';
    },
    () => {
      captchaState.value = 'failed';
      // The next attempt starts from the beginning.
      if (prepared === solution) prepared = null;
    },
  );
}

/** The solution for one request. Each can be used only once. */
export function takeCaptcha(): Promise<string> {
  prepareCaptcha();
  const { proof } = prepared!;
  prepared = null;
  return proof;
}

async function requestAndSolve(): Promise<string> {
  const challenge = await ofetch<CaptchaChallenge>('/api/v1/captcha', {
    credentials: 'same-origin',
    retry: 1,
    timeout: 20_000,
  });
  const number = await solveCaptcha(challenge);
  return `${challenge.salt}:${number}:${challenge.signature}`;
}

/**
 * Tries one number after another. Without a worker, because older Safari would need a weaker
 * Content-Security-Policy for it; the browser calculates the hashes beside the page anyway.
 */
export async function solveCaptcha({
  salt,
  challenge,
  max,
}: Pick<CaptchaChallenge, 'salt' | 'challenge' | 'max'>): Promise<number> {
  const encoder = new TextEncoder();
  for (let start = 0; start <= max; start += BATCH) {
    const length = Math.min(BATCH, max - start + 1);
    const hashes = await Promise.all(
      Array.from({ length }, (_, index) =>
        crypto.subtle.digest('SHA-256', encoder.encode(`${salt}:${start + index}`)),
      ),
    );
    const found = hashes.findIndex((hash) => toHex(hash) === challenge);
    if (found !== -1) return start + found;
  }
  throw new Error('The CAPTCHA has no solution.');
}

function toHex(hash: ArrayBuffer): string {
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
