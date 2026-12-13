import { toApiError } from '~/services/http';

/** A button that changes something: prevents double clicks and turns failures into a message. */
export function useAction() {
  const isRunning = ref(false);
  const notice = useNotice();

  async function run(task: () => Promise<void>, done?: string): Promise<boolean> {
    if (isRunning.value) return false;
    isRunning.value = true;
    notice.clear();
    try {
      await task();
      if (done) notice.success(done);
      return true;
    } catch (cause) {
      notice.failure(toApiError(cause).message);
      return false;
    } finally {
      isRunning.value = false;
    }
  }

  return { isRunning, run };
}
