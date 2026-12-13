interface Notice {
  text: string;
  tone: 'success' | 'error';
}

/**
 * A short message about what has just happened, such as "Sačuvano". UiNotice shows it and decides
 * how long it stays. It also goes when somebody starts the next action or opens another page.
 */
export function useNotice() {
  const notice = useState<Notice | null>('notice', () => null);
  return {
    notice,
    success: (text: string) => {
      notice.value = { text, tone: 'success' };
    },
    failure: (text: string) => {
      notice.value = { text, tone: 'error' };
    },
    clear: () => {
      notice.value = null;
    },
  };
}
