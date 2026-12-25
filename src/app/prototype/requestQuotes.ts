import { createSignal } from './store';

/**
 * Review change (simpler Request Quotes): Request Quotes is a pop-up over the page you're on (screens/homeowner/
 * _request-quotes.tsx, shown by StepPage), not a page of its own. Every way in goes through here: flow.go('C13', search)
 * and links to C13 (an old address or a draft's row), which land on the page behind it with ?request=<search>.
 * `search` says what it starts with: job=<draft>, task=<task>, item=<appliance>, vendor=<name>, title=, describe= (the
 * agent chat), typed=1 (what was filled in on Add Project, keepTyped), and from= / prop= for where the finished quote's breadcrumb starts.
 */
export type QuoteRequest = { n: number; search: string };

const signal = createSignal();
let open: QuoteRequest | null = null;
let n = 0;

/** What was filled in on Add Project before No Vendor Yet?, in Request Quotes' own fields: photos can't go in an address */
let typed: Record<string, string> = {};
export const keepTyped = (values: Record<string, string>) => void (typed = values);
export const getTyped = () => typed;

export function openRequestQuotes(search = '') {
  open = { n: ++n, search: search.replace(/^\?/, '') };
  signal.emit();
}
export function closeRequestQuotes() {
  if (!open) return;
  open = null;
  signal.emit();
}
/** The one open now, if any; re-renders when it opens or closes */
export function useRequestQuotes() {
  signal.useChanges();
  return open;
}
