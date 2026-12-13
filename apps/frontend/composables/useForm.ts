import type { ComputedRef, InjectionKey, Reactive, Ref } from 'vue';
import { toApiError } from '~/services/http';

/** What we need from a Zod schema. Naming Zod here would pull it into every page. */
interface Parser {
  safeParse(
    input: unknown,
  ):
    | { success: true }
    | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
}

interface FormOptions<Values extends object> {
  initial: () => Values;
  /** The same schema that the API uses, loaded only when somebody fills in the form. */
  schema?: () => Promise<Parser>;
  submit: (values: Values) => Promise<void>;
}

export interface Form<Values extends object = object> {
  id: string;
  /** Names of the fields as people see them, for the summary of errors. */
  labels: Map<string, string>;
  values: Reactive<Values>;
  errors: Ref<Record<string, string>>;
  /** A problem with the whole form, not with one field. */
  message: Ref<string>;
  isSubmitting: Ref<boolean>;
  isDirty: ComputedRef<boolean>;
  /** Grows with every failed attempt, so that the summary of errors can receive focus. */
  failures: Ref<number>;
  submit: () => Promise<boolean>;
  /** Downloads the validation rules while the person is still typing. */
  preload: () => void;
  reset: (values?: Values) => void;
  clearError: (path: string) => void;
}

// Type parameters don't survive injection, and fields need only names and errors.
export const FORM_KEY: InjectionKey<Form> = Symbol('form');

export function useForm<Values extends object>(options: FormOptions<Values>): Form<Values> {
  const id = useId();
  const values = reactive(options.initial()) as Reactive<Values>;
  const saved = ref(JSON.stringify(values));
  keepEarlyInput(values, (name) => document.getElementById(fieldId(id, name)));
  const errors = ref<Record<string, string>>({});
  const message = ref('');
  const isSubmitting = ref(false);
  const failures = ref(0);

  function reset(next?: Values): void {
    Object.assign(values, next ?? options.initial());
    saved.value = JSON.stringify(values);
    errors.value = {};
    message.value = '';
  }

  function fail(found: { path: string; message: string }[], text = ''): false {
    // The first message for each field: the others usually follow from it.
    errors.value = Object.fromEntries(
      [...found].reverse().map((item) => [item.path, item.message]),
    );
    message.value = text;
    failures.value += 1;
    return false;
  }

  async function submit(): Promise<boolean> {
    if (isSubmitting.value) return false;
    isSubmitting.value = true;
    errors.value = {};
    message.value = '';
    try {
      const input = toRaw(values) as Values;
      // Without the rules, after a short loss of connection for example, the API finds the mistakes.
      const schema = await options.schema?.().catch(() => undefined);
      const result = schema?.safeParse(input);
      if (result && !result.success) {
        return fail(
          result.error.issues.map((issue) => ({
            path: issue.path.map(String).join('.'),
            message: issue.message,
          })),
        );
      }
      await options.submit(input);
      saved.value = JSON.stringify(values);
      return true;
    } catch (cause) {
      const error = toApiError(cause);
      return fail(error.details, error.details.length > 0 ? '' : error.message);
    } finally {
      isSubmitting.value = false;
    }
  }

  return {
    id,
    labels: new Map(),
    values,
    errors,
    message,
    isSubmitting,
    isDirty: computed(() => JSON.stringify(values) !== saved.value),
    failures,
    submit,
    preload: () => {
      options.schema?.().catch(() => undefined);
    },
    reset,
    clearError: (path) => {
      if (path in errors.value) {
        errors.value = Object.fromEntries(
          Object.entries(errors.value).filter(([key]) => key !== path),
        );
      }
    },
  };
}

/** Connects a field with its label, hint and error. Every form control uses it. */
export function useField(name: () => string, hasHint: () => boolean, label?: () => string) {
  const form = inject(FORM_KEY, null);
  if (label) form?.labels.set(name(), label());
  const ownId = useId();
  const id = computed(() => fieldId(form?.id ?? ownId, name()));
  const error = computed(() => form?.errors.value[name()] ?? '');
  const describedBy = computed(
    () =>
      [error.value && `${id.value}-error`, hasHint() && `${id.value}-hint`]
        .filter(Boolean)
        .join(' ') || undefined,
  );
  return { id, error, describedBy, changed: () => form?.clearError(name()) };
}

export function fieldId(formId: string, name: string): string {
  return `${formId}-${name.replace(/[^a-zA-Z0-9]+/g, '-')}`;
}
