import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { DataTable } from '../../../components/DataTable/DataTable';
import { useFlow } from '../../prototype/flow';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { addDays, PRIORITY_RANK, TODAY, useTasks, type TaskPriority } from './_tasks';
import { PriorityMark } from './_task-fields';
import { homeTab } from './_home-links';
import './_task-suggestions.css';

/**
 * Review change: the agent's suggestions for a property, in one list shared by
 * - the suggestion box (TaskSuggestions) on each page a suggestion is about: Tasks, and Appliances or Budget for some.
 *   One at a time, each with its action, Snooze (back in a week) and Skip (was Ignore); with more than one, Previous and
 *   Next and "1 of 3" (wrapping round). The X hides that suggestion from its pages (Show on off): it stays on
 * - Suggestions, a page of the property (SuggestionsPage, Tools in its menu; the agent icon in the phone's header opens
 *   it): every one (a tag says what it's connected to, and when it expires) with its buttons and Show on, then what's
 *   snoozed, skipped or expired, to bring back.
 * Snooze or Skip in either place takes it out of both. Kept for the visit (sessionStorage). Sample suggestions until the
 * agent makes them.
 */
export type SuggestionPage = 'plan' | 'appliances' | 'budget';
/** `about`: what it's connected to, as a tag in the Suggestions panel (Tasks, Service Plan, Rebate, Project, Manual…);
 *  `made`: the day the agent made it (YYYY-MM-DD), from which it expires (Suggestion expiry setting) */
type Suggestion = { id: string; title: string; body: string; action: string; go: 'project' | 'service-plan' | 'savings'; pages: SuggestionPage[]; about: string; made: string; tasks?: string[] };

const SUGGESTIONS: Suggestion[] = [
  {
    id: 'bundle-hvac',
    title: 'Bundle 2 HVAC tasks?',
    body: 'Coil cleaning and the next filter change are both due in December. I can ask one pro to do both.',
    action: 'Ask',
    go: 'project',
    pages: ['plan'],
    about: 'Tasks',
    made: '2026-11-16',
    tasks: ['coils', 'hvac-filter'],
  },
  {
    id: 'service-plan-ac',
    title: 'Put your AC care on a service plan?',
    body: 'Your AC needs a pro twice a year. A service plan books both visits for you, usually for less.',
    action: 'View',
    go: 'service-plan',
    pages: ['plan', 'appliances'],
    about: 'Service Plan',
    made: '2026-11-12',
    tasks: ['coils', 'hvac-filter'],
  },
  {
    id: 'bundle-plumbing',
    title: 'Bundle 2 plumbing tasks?',
    body: 'Flushing the water heater and testing the main shutoff are both due in January. One plumber can do both in one visit.',
    action: 'Ask',
    go: 'project',
    pages: ['plan'],
    about: 'Tasks',
    made: '2026-11-18',
    tasks: ['flush-wh'],
  },
  {
    id: 'rebate-heat-pump',
    title: 'Claim the $300 heat pump rebate?',
    body: 'Your new heat pump qualifies, and the utility’s deadline is Jan 31. I can fill in the claim from your invoice.',
    action: 'View',
    go: 'savings',
    pages: ['budget'],
    about: 'Rebate',
    made: '2026-11-10',
  },
];

// Skipped: gone until brought back; snoozed: back in a week (in TODAY's terms, so for the visit here). In sessionStorage.
const IGNORED = 'hc-task-suggestions-ignored';
const SNOOZED = 'hc-task-suggestions-snoozed';
const signal = createSignal();
const ignored = () => loadJson<string[]>('session', IGNORED, []);
const snoozed = () => loadJson<Record<string, string>>('session', SNOOZED, {});

// Review change: suggestions expire a set number of days after the agent makes them (10 by default; Account settings,
// Suggestions), or never. Brought back (Bring Back on an expired one) counts from that day instead.
export const EXPIRY_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '10', label: '10 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
  { value: 'never', label: 'Never' },
];
const EXPIRY = 'hc-suggestion-expiry';
const RENEWED = 'hc-task-suggestions-renewed';
export const expiryDays = () => loadJson<string>('session', EXPIRY, '10');
export function setExpiryDays(v: string) {
  saveJson('session', EXPIRY, v);
  signal.emit();
}
export const useExpiryDays = () => {
  signal.useChanges();
  return expiryDays();
};
const renewed = () => loadJson<Record<string, string>>('session', RENEWED, {});
/** The day it expires (YYYY-MM-DD), or null when they never do */
const expiresOn = (s: Suggestion) => {
  const days = expiryDays();
  return days === 'never' ? null : addDays(renewed()[s.id] ?? s.made, Number(days));
};
const isExpired = (s: Suggestion) => {
  const on = expiresOn(s);
  return !!on && on <= TODAY;
};
const shortDay = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
/** "Expires Nov 26 (8 days)", "Expires tomorrow", "Expires today"; nothing when they never expire */
function expiryText(s: Suggestion) {
  const on = expiresOn(s);
  if (!on) return null;
  const left = Math.round((new Date(`${on}T12:00`).getTime() - new Date(`${TODAY}T12:00`).getTime()) / 86400000);
  return left <= 1 ? 'Expires tomorrow' : `Expires ${shortDay(on)} (${left} days)`;
}
function Expiry({ s }: { s: Suggestion }) {
  const text = expiryText(s);
  return text ? (
    <span className="hc-suggest-expiry hc-small" title={`Suggestions expire ${expiryDays()} days after they're made (Account settings)`}>
      <Icon name="clock" size={16} />
      {text}
    </span>
  ) : null;
}
const isSnoozed = (id: string) => {
  const until = snoozed()[id];
  return !!until && until > TODAY;
};
function skip(id: string) {
  saveJson('session', IGNORED, [...new Set([...ignored(), id])]);
  signal.emit();
}
function snooze(id: string) {
  saveJson('session', SNOOZED, { ...snoozed(), [id]: addDays(TODAY, 7) });
  signal.emit();
}
/** Back in the list (from snoozed or skipped) */
function restore(id: string) {
  saveJson('session', IGNORED, ignored().filter((x) => x !== id));
  const s = SUGGESTIONS.find((x) => x.id === id);
  if (s && isExpired(s)) saveJson('session', RENEWED, { ...renewed(), [id]: TODAY });
  const later = { ...snoozed() };
  delete later[id];
  saveJson('session', SNOOZED, later);
  signal.emit();
}
// Review change: which suggestions show on their pages. Each one shows in the box on the page it's about (Tasks,
// Appliances, Budget) until it's hidden: Show on page off on Suggestions, or the box's X. Hidden ones stay on Suggestions.
// Kept for the visit (sessionStorage).
const HIDDEN = 'hc-task-suggestions-hidden';
const hiddenIds = () => loadJson<string[]>('session', HIDDEN, []);
const isHidden = (id: string) => hiddenIds().includes(id);
export function setSuggestionShown(id: string, shown: boolean) {
  saveJson('session', HIDDEN, shown ? hiddenIds().filter((x) => x !== id) : [...new Set([...hiddenIds(), id])]);
  signal.emit();
}
const pending = () => SUGGESTIONS.filter((s) => !ignored().includes(s.id) && !isSnoozed(s.id) && !isExpired(s));
const heldAs = (s: Suggestion) => (ignored().includes(s.id) ? 'skipped' : isSnoozed(s.id) ? 'snoozed' : isExpired(s) ? 'expired' : null);
/** The pages a suggestion shows on, by their menu names */
export const PAGE_LABELS: Record<SuggestionPage, string> = { plan: 'Tasks', appliances: 'Appliances', budget: 'Budget' };
const pagesText = (s: Suggestion) => s.pages.map((p) => PAGE_LABELS[p]).join(' and ');

/** Its action: Ask opens New project (`project`, its search), View the service plans (C69) or Savings (C27) */
function useRun(project: string) {
  const flow = useFlow();
  return (s: Suggestion) => (s.go === 'service-plan' ? flow.go('C69') : s.go === 'savings' ? flow.go('C27') : flow.go('C13', project));
}

function Actions({ s, project, agent = false }: { s: Suggestion; project: string; agent?: boolean }) {
  const run = useRun(project);
  const flow = useFlow();
  return (
    <div className="hc-task-suggest__actions">
      <Button size="small" onClick={() => run(s)}>
        {s.action}
      </Button>
      {/* Review change: on Suggestions, Agent opens a chat with the agent about this suggestion (C09 ?ask=) */}
      {agent && (
        <Button size="small" variant="secondary" leadingIcon="agent" aria-label={`Ask the agent: ${s.title}`} onClick={() => flow.go('C09', `?ask=${encodeURIComponent(s.title)}`)}>
          Agent
        </Button>
      )}
      <Button size="small" variant="secondary" title="Remind me in a week" onClick={() => snooze(s.id)}>
        Snooze
      </Button>
      <Button size="small" variant="secondary" onClick={() => skip(s.id)}>
        Skip
      </Button>
    </div>
  );
}

/** Review change: the highest priority among the tasks a suggestion is about (Normal when it's about none) */
function usePriorityOf() {
  const { tasks } = useTasks();
  return (s: Suggestion): TaskPriority => {
    const mine = tasks.filter((t) => s.tasks?.includes(t.id));
    return mine.reduce<TaskPriority>((p, t) => (PRIORITY_RANK[t.priority] < PRIORITY_RANK[p] ? t.priority : p), 'Normal');
  };
}
/** Suggestions about High priority tasks first, then in the order they were made */
const byPriority = (list: Suggestion[], of: (s: Suggestion) => TaskPriority) => [...list].sort((a, b) => PRIORITY_RANK[of(a)] - PRIORITY_RANK[of(b)]);

/**
 * The box on a page (`page`: which suggestions are about it); `project`: the New project search for Ask.
 * Review change: the X hides the suggestion it shows from its pages (was: the whole box on this page). A note takes its
 * place saying where it went (still on Suggestions), with Undo and a link there.
 */
export function TaskSuggestions({ project, page = 'plan' }: { project: string; page?: SuggestionPage }) {
  signal.useChanges();
  const priorityOf = usePriorityOf();
  const shown = byPriority(pending().filter((s) => s.pages.includes(page) && !isHidden(s.id)), priorityOf);
  const [at, setAt] = useState(0);
  const [justHid, setJustHid] = useState<Suggestion | null>(null);
  const note = justHid && isHidden(justHid.id) && (
    <div className="hc-task-suggest-note hc-small" role="status">
      <Icon name="visibility" size={16} />
      <span className="hc-task-suggest-note__text">
        <strong>Hidden from {pagesText(justHid)}.</strong> It’s still on Suggestions, where you can show it again.
      </span>
      <Button variant="tertiary" size="small" onClick={() => setSuggestionShown(justHid.id, true)}>
        Undo
      </Button>
      <Link className="hc-medium-semibold hc-focus-ring hc-task-suggest-note__link" to={homeTab('suggestions')}>
        Suggestions
      </Link>
    </div>
  );
  if (shown.length === 0) return note || null;
  const i = Math.min(at, shown.length - 1);
  const s = shown[i];
  const many = shown.length > 1;
  return (
    <>
      {note}
      <section className="hc-task-suggest" aria-label="Suggestions" aria-roledescription="carousel">
        <div className="hc-task-suggest__top">
          <span className="hc-task-suggest__label hc-small">
            <Icon name="agent" size={16} />
            Suggestion
          </span>
          {many && (
            <div className="hc-task-suggest__pager">
              <Button variant="tertiary" size="small" icon="arrow-back" aria-label="Previous suggestion" onClick={() => setAt((i - 1 + shown.length) % shown.length)} />
              <span className="hc-small hc-muted" aria-live="polite">
                {i + 1} of {shown.length}
              </span>
              <Button
                variant="tertiary"
                size="small"
                icon="arrow-back"
                className="hc-task-suggest__next"
                aria-label="Next suggestion"
                onClick={() => setAt((i + 1) % shown.length)}
              />
            </div>
          )}
          <Button
            variant="tertiary"
            size="small"
            icon="close"
            className="hc-task-suggest__close"
            aria-label={`Hide this suggestion from ${pagesText(s)}`}
            title={`Hide from ${pagesText(s)} (it stays on Suggestions)`}
            onClick={() => {
              setSuggestionShown(s.id, false);
              setJustHid(s);
            }}
          />
        </div>
        <div className="hc-task-suggest__body">
          <div className="hc-task-suggest__text">
            <p className="hc-small">
              {s.tasks?.length ? <><PriorityMark priority={priorityOf(s)} />{' '}</> : null}<strong>{s.title}</strong> {s.body}
            </p>
            <Expiry s={s} />
          </div>
          <Actions s={s} project={project} />
        </div>
      </section>
    </>
  );
}

/** Review change: the Suggestions icon in the property's header (the phone): opens the Suggestions page, with how many are waiting */
export function SuggestionsButton() {
  const waiting = useSuggestionsWaiting();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  return (
    <span className="hc-c95-iconbadge">
      <Button
        variant="secondary"
        size="small"
        icon="agent"
        title="Suggestions"
        aria-label={waiting ? `Suggestions, ${waiting} waiting` : 'Suggestions'}
        onClick={() => navigate(homeTab('suggestions'))}
        aria-current={params.get('tab') === 'suggestions' ? 'page' : undefined}
      />
      {waiting > 0 && (
        <span className="hc-c95-iconbadge__count" aria-hidden>
          {waiting}
        </span>
      )}
    </span>
  );
}

/** How many suggestions are waiting (the count on the Suggestions icon and the property menu's Suggestions row) */
export function useSuggestionsWaiting() {
  signal.useChanges();
  return pending().length;
}

const STATUS_LABEL = { waiting: 'Waiting', snoozed: 'Snoozed', skipped: 'Skipped', expired: 'Expired' } as const;
const statusOf = (s: Suggestion) => heldAs(s) ?? 'waiting';

/**
 * Review change: Suggestions, a page of the property (Tools, was a pop-up): every suggestion from the agent, waiting ones
 * first, then snoozed, skipped and expired (Bring Back). Each waiting one has Show on <its pages>: on, it also shows in the
 * box on those pages; off (or the box's X), it's here only. One line of tools (search, Filter, Sort); the line above
 * says how showing works.
 */
export function SuggestionsPage({ project, mobile }: { project: string; mobile: boolean }) {
  signal.useChanges();
  const priorityOf = usePriorityOf();
  const rank = { waiting: 0, snoozed: 1, skipped: 2, expired: 3 } as const;
  const rows = byPriority(SUGGESTIONS, priorityOf).sort((a, b) => rank[statusOf(a)] - rank[statusOf(b)]);
  const statusLine = (s: Suggestion) => {
    const k = statusOf(s);
    return k === 'snoozed' ? `Snoozed until ${shortDay(snoozed()[s.id])}` : k === 'expired' ? `Expired ${shortDay(expiresOn(s)!)}` : STATUS_LABEL[k];
  };
  const item = (s: Suggestion) => {
    const waiting = statusOf(s) === 'waiting';
    return (
      <li key={s.id} className={['hc-suggest-menu__item', !waiting && 'hc-suggest-page__item--held'].filter(Boolean).join(' ')}>
        <div className="hc-suggest-menu__meta">
          <StatusPill label={s.about} tone="neutral" />
          {waiting ? <Expiry s={s} /> : <span className="hc-small hc-muted">{statusLine(s)}</span>}
        </div>
        <p className="hc-small">
          {s.tasks?.length ? <><PriorityMark priority={priorityOf(s)} />{' '}</> : null}<strong>{s.title}</strong> {s.body}
        </p>
        <div className="hc-suggest-page__foot">
          {waiting ? (
            <Actions s={s} project={project} agent />
          ) : (
            <Button size="small" variant="secondary" onClick={() => restore(s.id)}>
              Bring Back
            </Button>
          )}
          {waiting && (
            <Switch
              className="hc-suggest-page__show"
              label={`Show on ${pagesText(s)}`}
              checked={!isHidden(s.id)}
              onCheckedChange={(on) => setSuggestionShown(s.id, on)}
            />
          )}
        </div>
      </li>
    );
  };
  return (
    <div className="hc-suggest-page">
      <h2 className="hc-visually-hidden">Suggestions</h2>
      <p className="hc-suggest-page__how hc-small hc-muted">
        <Icon name="information" size={16} />
        <span>
          Ideas from your agent for this property. Each one also shows on the page it’s about. Turn off <strong>Show on</strong>, or
          press X on it there, to keep it here only.
        </span>
      </p>
      <DataTable<Suggestion>
        id="property-suggestions"
        label="suggestions"
        layout="list"
        compactTools
        rows={rows}
        rowKey={(s) => s.id}
        searchText={(s) => [s.title, s.body, s.about, pagesText(s)].join(' ')}
        columns={[
          { key: 'title', label: 'Suggestion', value: (s) => s.title, render: (s) => s.title },
          { key: 'status', label: 'Status', filter: true, value: (s) => STATUS_LABEL[statusOf(s)], render: (s) => STATUS_LABEL[statusOf(s)] },
          { key: 'about', label: 'About', filter: true, value: (s) => s.about, render: (s) => s.about },
          { key: 'shows', label: 'Shows on', filter: true, sortable: false, value: (s) => (isHidden(s.id) ? 'Hidden' : pagesText(s)), render: (s) => pagesText(s) },
          { key: 'expires', label: 'Expires', value: (s) => expiresOn(s), render: (s) => expiryText(s) ?? '—' },
        ]}
        renderList={(found) =>
          found.length ? <ul className={['hc-suggest-menu__list', mobile && 'hc-suggest-page__list--phone'].filter(Boolean).join(' ')}>{found.map(item)}</ul> : null
        }
      />
    </div>
  );
}
