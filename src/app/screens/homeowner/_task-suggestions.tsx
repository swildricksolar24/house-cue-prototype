import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { addDays, PRIORITY_RANK, TODAY, useTasks, type TaskPriority } from './_tasks';
import { PriorityMark } from './_task-fields';
import './_task-suggestions.css';

/**
 * Review change: the agent's suggestions for a property, in one list shared by
 * - the suggestion box (TaskSuggestions) on each page a suggestion is about: Tasks, and Appliances or Budget for some.
 *   One at a time, each with its action, Snooze (back in a week) and Skip (was Ignore); with more than one, Previous and
 *   Next and "1 of 3" (wrapping round). The X hides the box on that page only (for the visit): the suggestions stay in
 * - the Suggestions button (SuggestionsButton) in the property's header, by People: an agent icon with how many are
 *   waiting, opening every one (a tag says what it's connected to, and when it expires) with its buttons, and at the bottom what's snoozed or skipped, to bring back.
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

// Skipped: gone until brought back; snoozed: back in a week (in TODAY's terms, so for the visit here); closed: the pages
// whose box the X hid. All in sessionStorage.
const IGNORED = 'hc-task-suggestions-ignored';
const SNOOZED = 'hc-task-suggestions-snoozed';
const CLOSED = 'hc-task-suggestions-closed-pages';
const signal = createSignal();
const ignored = () => loadJson<string[]>('session', IGNORED, []);
const snoozed = () => loadJson<Record<string, string>>('session', SNOOZED, {});
const closed = () => loadJson<SuggestionPage[]>('session', CLOSED, []);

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
function closeOn(page: SuggestionPage) {
  saveJson('session', CLOSED, [...new Set([...closed(), page])]);
  signal.emit();
}
const pending = () => SUGGESTIONS.filter((s) => !ignored().includes(s.id) && !isSnoozed(s.id) && !isExpired(s));
const held = () => SUGGESTIONS.filter((s) => ignored().includes(s.id) || isSnoozed(s.id) || isExpired(s));
const heldAs = (s: Suggestion) => (ignored().includes(s.id) ? 'skipped' : isSnoozed(s.id) ? 'snoozed' : 'expired');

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
      {/* Review change: in the Suggestions pop-up, Agent opens a chat with the agent about this suggestion (C09 ?ask=) */}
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

/** The box on a page (`page`: which suggestions are about it); `project`: the New project search for Ask */
export function TaskSuggestions({ project, page = 'plan' }: { project: string; page?: SuggestionPage }) {
  signal.useChanges();
  const priorityOf = usePriorityOf();
  const shown = byPriority(pending().filter((s) => s.pages.includes(page)), priorityOf);
  const [at, setAt] = useState(0);
  if (shown.length === 0 || closed().includes(page)) return null;
  const i = Math.min(at, shown.length - 1);
  const s = shown[i];
  const many = shown.length > 1;
  return (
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
          aria-label="Hide suggestions here"
          title="Hide here (they stay under Suggestions at the top)"
          onClick={() => closeOn(page)}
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
  );
}

/** The Suggestions button in the property's header and its panel */
export function SuggestionsButton({ project }: { project: string }) {
  signal.useChanges();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  const list = pending();
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
  return (
    <span className="hc-suggest-menu__anchor" ref={ref} onKeyDown={onKey}>
      <span className="hc-c95-iconbadge">
      <Button
        variant="secondary"
        size="small"
        icon="agent"
        title="Suggestions"
        aria-label={list.length ? `Suggestions, ${list.length} waiting` : 'Suggestions'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      />
      {list.length > 0 && (
        <span className="hc-c95-iconbadge__count" aria-hidden>
          {list.length}
        </span>
      )}
      </span>
      {open && (
        <div className="hc-suggest-menu" role="dialog" aria-label="Suggestions">
          <SuggestionsPanelBody project={project} onClose={() => setOpen(false)} />
        </div>
      )}
    </span>
  );
}

/** How many suggestions are waiting (the count on the Suggestions button and the property menu's Suggestions row) */
export function useSuggestionsWaiting() {
  signal.useChanges();
  return pending().length;
}

/** The Suggestions panel's inside: the waiting suggestions, then the snoozed, skipped and expired ones */
function SuggestionsPanelBody({ project, onClose }: { project: string; onClose: () => void }) {
  signal.useChanges();
  const [showHeld, setShowHeld] = useState(false);
  const priorityOf = usePriorityOf();
  const list = byPriority(pending(), priorityOf);
  const back = held();
  const heldLine = (['snoozed', 'skipped', 'expired'] as const)
    .map((k) => [k, back.filter((s) => heldAs(s) === k).length] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${k}`)
    .join(' · ');
  const setOpen = (_: boolean) => onClose();
  return (
    <>
      <div className="hc-suggest-menu__head">
        <h2 className="hc-body-bold">Suggestions</h2>
        <Button variant="tertiary" size="small" icon="close" className="hc-suggest-menu__close" aria-label="Close" onClick={() => setOpen(false)} />
      </div>
      {list.length === 0 ? (
        <p className="hc-small hc-muted">Nothing waiting. New suggestions from the agent show up here.</p>
      ) : (
        <ul className="hc-suggest-menu__list">
          {list.map((s) => (
            <li key={s.id} className="hc-suggest-menu__item">
              <div className="hc-suggest-menu__meta">
                <StatusPill label={s.about} tone="neutral" />
                <Expiry s={s} />
              </div>
              <p className="hc-small">
                {s.tasks?.length ? <><PriorityMark priority={priorityOf(s)} />{' '}</> : null}<strong>{s.title}</strong> {s.body}
              </p>
              <Actions s={s} project={project} agent />
            </li>
          ))}
        </ul>
      )}
      {back.length > 0 && (
        <div className="hc-suggest-menu__held">
          <button type="button" className="hc-suggest-menu__toggle hc-small" aria-expanded={showHeld} onClick={() => setShowHeld((v) => !v)}>
            {heldLine}
            <Icon name="arrow-back" size={16} className={showHeld ? 'is-open' : undefined} />
          </button>
          {showHeld && (
            <ul className="hc-suggest-menu__list">
              {back.map((s) => (
                <li key={s.id} className="hc-suggest-menu__item hc-suggest-menu__item--held">
                  <p className="hc-small">
                    <strong>{s.title}</strong>{' '}
                    <span className="hc-muted">
                      {heldAs(s) === 'skipped' ? 'Skipped' : heldAs(s) === 'snoozed' ? `Snoozed until ${shortDay(snoozed()[s.id])}` : `Expired ${shortDay(expiresOn(s)!)}`}
                    </span>
                  </p>
                  <Button size="small" variant="secondary" onClick={() => restore(s.id)}>
                    Bring Back
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Review change: the Suggestions panel opened from a row of the property's side menu (shells/SectionNav): it sits to
 * the right of the row, over the page. A click outside it (but not on its row, data-suggest-trigger) or Esc closes it.
 */
export function SuggestionsPanel({ project, anchor, onClose }: { project: string; anchor: DOMRect; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element;
      if (ref.current?.contains(t) || (t instanceof Element && t.closest('[data-suggest-trigger]'))) return;
      onClose();
    };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  const top = Math.max(16, Math.min(anchor.top, window.innerHeight - 360));
  return createPortal(
    <div ref={ref} className="hc-suggest-menu hc-suggest-menu--side" role="dialog" aria-label="Suggestions" style={{ top, left: anchor.right + 8, maxHeight: `calc(100vh - ${top + 16}px)` }}>
      <SuggestionsPanelBody project={project} onClose={onClose} />
    </div>,
    document.body,
  );
}
