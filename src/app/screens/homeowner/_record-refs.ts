/**
 * Review change (quotes and projects are separate): the numbers a quote request (Q-####) and a project (PR-####) go by,
 * worked out from the record's id so every page, list and link shows the same ones. A request has its Q number from the
 * start; its project gets a PR number only once a vendor is chosen.
 */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The sample requests keep their own number (Q-3104); every other request gets a steady one above them */
export const quoteRefOf = (id: string) => (/^Q-\d+$/.test(id) ? id : `Q-${3200 + (hash(id) % 700)}`);

/** Fixed numbers: the sample requests' projects, and the furnace filter, whose worked-out one another project has */
const PROJECT_REFS: Record<string, string> = { 'Q-3104': 'PR-4102', 'Q-3109': 'PR-4088', 'ra-furnace-filter': 'PR-4095' };
export const projectRefOf = (id: string) => (PROJECT_REFS[id] ?? `PR-${4100 + (hash(id) % 800)}`);
