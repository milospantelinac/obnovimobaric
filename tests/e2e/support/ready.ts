import { type FullConfig, request } from '@playwright/test';
import type { InitiativeInfo } from '@obnovimo/shared';

const PATIENCE_MS = 120_000;

/** Waits until the site answers, and refuses to work with one that belongs to real people. */
export default async function waitForSite(config: FullConfig): Promise<void> {
  const { baseURL, ignoreHTTPSErrors } = config.projects[0]!.use;
  const context = await request.newContext({ baseURL, ignoreHTTPSErrors });
  const isReady = async (path: string): Promise<boolean> => {
    try {
      return (await context.get(path, { timeout: 5_000 })).ok();
    } catch {
      return false;
    }
  };

  const deadline = Date.now() + PATIENCE_MS;
  while (!((await isReady('/api/v1/health/ready')) && (await isReady('/')))) {
    if (Date.now() > deadline) {
      throw new Error(`${baseURL} doesn't answer. Start the site with: npm run e2e:up`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  const initiative = (await (await context.get('/api/v1/initiative')).json()) as InitiativeInfo;
  await context.dispose();
  if (!initiative.isDemo) {
    throw new Error(
      `${baseURL} has no demo data. The tests open accounts and publish projects, so they must never ` +
        'run against a real site.',
    );
  }
}
