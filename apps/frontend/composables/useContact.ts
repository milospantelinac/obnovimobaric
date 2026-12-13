import type { RevealedContact } from '@obnovimo/shared';
import { toApiError } from '~/services/http';

/**
 * The phone number of one family or of one person who offers help. It isn't part of the page: it
 * arrives only after a visitor asks for it, and it is forgotten when the visitor leaves the site.
 */
export function useContact(id: string, load: () => Promise<RevealedContact>) {
  const contact = useState<RevealedContact | null>(`contact:${id}`, () => null);
  const error = useState<string>(`contact-error:${id}`, () => '');
  const isLoading = useState<boolean>(`contact-loading:${id}`, () => false);

  async function reveal(): Promise<RevealedContact | null> {
    if (contact.value || isLoading.value) return contact.value;
    isLoading.value = true;
    error.value = '';
    try {
      contact.value = await load();
    } catch (cause) {
      error.value = toApiError(cause).message;
    } finally {
      isLoading.value = false;
    }
    return contact.value;
  }

  return { contact, error, isLoading, reveal };
}
