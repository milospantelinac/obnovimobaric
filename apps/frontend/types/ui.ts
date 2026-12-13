/** What pages and helpers hand over to the components in components/ui. */

/** One step of the path to a page. The last one, the page itself, has no address. */
export interface Crumb {
  label: string;
  to?: string;
}

/** One answer of a list that opens. */
export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectGroup {
  label: string;
  options: SelectOption[];
}

/** One radio button or checkbox. */
export interface Choice<Value extends string> {
  value: Value;
  label: string;
  hint?: string;
}
