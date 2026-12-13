import type { ImageKind, OwnerImage } from '@obnovimo/shared';
import { toApiError } from '~/services/http';

export interface PhotoUpload {
  key: string;
  file: File;
  name: string;
  /** From 0 to 1. After that the server is still working on the photograph. */
  progress: number;
  state: 'waiting' | 'sending' | 'failed';
  error: string;
}

/**
 * Sends photographs one after another. On a weak connection several at once would all be slow, and
 * a failure in the middle would leave nobody sure what has arrived.
 */
export function usePhotoUpload(options: {
  projectId: string;
  kind: () => ImageKind;
  updateId?: () => string | undefined;
  onUploaded: (image: OwnerImage) => void;
}) {
  const api = useApi();
  const uploads = ref<PhotoUpload[]>([]);
  const isSending = ref(false);
  const hasFailed = computed(() => uploads.value.some(({ state }) => state === 'failed'));

  function add(files: Iterable<File>): void {
    for (const file of files) {
      uploads.value.push({
        key: randomId(),
        file,
        name: file.name,
        progress: 0,
        state: 'waiting',
        error: '',
      });
    }
    void sendAll();
  }

  async function sendAll(): Promise<void> {
    if (isSending.value) return;
    isSending.value = true;
    for (;;) {
      const next = uploads.value.find(({ state }) => state === 'waiting');
      if (!next) break;
      await send(next);
    }
    isSending.value = false;
  }

  async function send(upload: PhotoUpload): Promise<void> {
    upload.state = 'sending';
    upload.progress = 0;
    upload.error = '';
    try {
      const photo = await preparePhoto(upload.file);
      const problem = photoProblem(photo);
      if (problem) throw new Error(problem);

      const form = new FormData();
      // Text fields go first: the server reads them while the file is still arriving.
      form.append('kind', options.kind());
      const updateId = options.updateId?.();
      if (updateId) form.append('updateId', updateId);
      form.append('file', photo, 'fotografija');
      const image = await api.projects.uploadImage(options.projectId, form, (share) => {
        upload.progress = share;
      });
      remove(upload.key);
      options.onUploaded(image);
    } catch (cause) {
      upload.state = 'failed';
      upload.error =
        cause instanceof Error && cause.constructor === Error
          ? cause.message
          : toApiError(cause).message;
    }
  }

  function retry(upload: PhotoUpload): void {
    upload.state = 'waiting';
    void sendAll();
  }

  function remove(key: string): void {
    uploads.value = uploads.value.filter((upload) => upload.key !== key);
  }

  return { uploads, isSending, hasFailed, add, retry, remove };
}
