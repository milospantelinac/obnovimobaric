import type { OwnerRequirement } from '@obnovimo/shared';

/** "Somebody will bring this": the family's own label for help that was agreed over the phone. */
export function useNeedArrangement() {
  const api = useApi();
  const { reload } = useManagedProject();
  const { isRunning, run } = useAction();

  /** An accepted offer already says the same, so there is nothing to press. */
  const canMark = (need: OwnerRequirement): boolean =>
    !need.markedArranged && need.arrangement !== 'FULL';

  function setArranged(need: OwnerRequirement, arranged: boolean): Promise<boolean> {
    return run(
      async () => {
        await api.requirements.setArranged(need.id, arranged);
        await reload();
      },
      arranged
        ? `Označeno kao dogovoreno: ${need.title}. Kada stigne, potvrdite prijem.`
        : `Više nije označeno kao dogovoreno: ${need.title}.`,
    );
  }

  return { isArranging: isRunning, canMark, setArranged };
}
