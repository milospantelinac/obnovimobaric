import type { OwnerProject } from '@obnovimo/shared';
import type { InjectionKey, Ref } from 'vue';

export interface ManagedProject {
  project: Ref<OwnerProject>;
  /** After a change whose answer isn't the whole project. Fails like any other request. */
  reload: () => Promise<void>;
}

export const MANAGED_PROJECT: InjectionKey<ManagedProject> = Symbol('managed project');

/**
 * The project that its owner is working on. The page above loads it once, and all parts of the
 * dashboard and the wizard share that copy.
 */
export function useManagedProject(): ManagedProject {
  const managed = inject(MANAGED_PROJECT);
  if (!managed) throw new Error('No page above provides a project');
  return managed;
}
