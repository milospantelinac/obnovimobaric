/** Asks before typed text is lost. */
export function useUnsavedChanges(hasChanges: () => boolean): void {
  const onUnload = (event: BeforeUnloadEvent): void => {
    if (hasChanges()) event.preventDefault();
  };
  onMounted(() => window.addEventListener('beforeunload', onUnload));
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload));

  onBeforeRouteLeave(() => {
    if (!hasChanges()) return true;
    return window.confirm('Niste sačuvali izmene. Da li želite da napustite stranicu?');
  });
}
