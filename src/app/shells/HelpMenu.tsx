import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Checkbox } from '../../components/Checkbox/Checkbox';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { Input } from '../../components/Input/Input';
import { StatusPill } from '../../components/StatusPill/StatusPill';
import { helpArticles, proHelpArticles } from '../data/helpArticles';
import { setExplainerMode, useExplainerMode } from '../prototype/explainer';
import { useOptionalFlow } from '../prototype/flow';
import {
  endTour,
  FEEDBACK_KINDS,
  markSeen,
  markVisited,
  openHelpDialog,
  PROBLEM_KINDS,
  resetGuide,
  sendFeedback,
  sendReport,
  showSent,
  startTour,
  useHelpState,
  useHelpUi,
  type HelpSide,
} from '../prototype/helpData';
import { getActiveUser, screenPath } from '../prototype/journeys';
import { useCurrentHome } from '../prototype/HomeContext';
import { propertyName } from '../prototype/homeNickname';
import { isNewUser } from '../prototype/newUser';
import { portfolioProperties } from '../data/sample';
import { Radio } from '../../components/Radio/Radio';
import { usePrototype } from '../prototype/PrototypeContext';
import { AttachmentsEditor } from '../screens/homeowner/_task-attachments';
import { Segments } from '../screens/homeowner/_repeat-picker';
import { SupportChatDialog } from '../screens/vendor/_support-chat';
import { useMyAccounts } from './AccountSwitcher';
import { FormDialog } from './EditDialog';
import { GUIDES, newsFor, SHORTCUTS, type GuideStep } from './helpContent';
import { emergencyDisabled } from './navPaths';
import { TourOverlay } from './Tour';
import { tourFor, TOURS, toursFor } from './tours';
import './HelpMenu.css';

/**
 * Review change: Help opens a menu of ways to get help, instead of going straight to the Help page.
 *
 * Web: the side menu's Help icon (the pro menu's Help row) opens it above the button. Phone: the Help row on the Account
 * tab opens it as a bottom sheet. In order:
 * - Search help articles: the first four matches as you type, each opening its article on the Help page; "See all"
 *   opens the Help page with the search.
 * - Learn: Tour This Page (or Take a Tour, a list of pages, where the page has no tour), Getting Started (a short list
 *   of pages to open, ticked as you open them, "3 of 7"), What's New (a red count of entries you haven't seen), Resource
 *   Hub (C96: guides, DIY steps and videos; not for pros yet) and Explainer Mode (the same switch as in the account menu).
 * - Get Help: Help Center (the Help page: C32, or V28 for a pro), Chat with Support (a chat with a person, about the
 *   page you're on), Ask the Agent (not for pros) and Keyboard Shortcuts (web).
 * - Tell Us: Report a Problem (kind, what happened, screenshots or files, and this page's details; it becomes a ticket
 *   in the support console's inbox, and you get its number) and Send Feedback.
 * - At the bottom, Report Emergency (the property page's button; not for pros or landlords), which asks which property
 *   and then opens the emergency request, and whether everything is working.
 * Arrow keys move through it, Esc closes it and focus goes back to the button. Picking something closes it.
 * HelpHost (in every page) draws the pop-ups and the tour, ticks Getting Started steps, and on the web opens Keyboard
 * Shortcuts with ? and the side menu's search with /.
 */

/** Who's using the app: the user in the address (support and admin have their own consoles, with no Help menu) */
export function helpSide(): HelpSide {
  const u = getActiveUser();
  return u === 'landlord' || u === 'tenant' || u === 'pro' ? u : 'homeowner';
}
const helpCenterPath = (side: HelpSide) => (side === 'pro' ? screenPath('V28', 'pro') : screenPath('C32', side));

/** The page you're on, for a report or a chat: its heading, address and device */
function currentPage(device: string) {
  const h = document.querySelector('.hc-web-shell__main h1, .hc-mobile-shell h1, .hc-app-bar h1, h1');
  // The address without the prototype's own settings (device, theme, state)
  const params = new URLSearchParams(window.location.search);
  for (const k of ['device', 'theme', 'state', 'profile']) params.delete(k);
  const search = params.toString();
  const heading = h?.textContent?.trim() || 'This page';
  // The dashboard's heading is a greeting
  const name = /^good (morning|afternoon|evening)\b/i.test(heading) ? 'Dashboard' : heading;
  return { name, path: window.location.pathname + (search ? `?${search}` : ''), device: device === 'mobile' ? 'Phone' : 'Web' };
}

/** A Getting Started step is done once you've opened its page or finished its tour */
const guideDone = (g: GuideStep, s: { visited: string[]; toursDone: string[] }) => s.visited.includes(g.id) || (!!g.tour && s.toursDone.includes(g.tour));

/** Starts a tour, opening its page first when you're somewhere else */
function useBeginTour() {
  const navigate = useNavigate();
  const flow = useOptionalFlow();
  const [params] = useSearchParams();
  const side = helpSide();
  return (id: string) => {
    const t = TOURS.find((x) => x.id === id);
    if (!t) return;
    if (tourFor(side, flow?.step.code, params)?.id !== id) navigate(screenPath(t.code, side) + (t.search ?? ''));
    startTour(id);
  };
}

/* ---------------- The menu ---------------- */

function HelpMenuContent({ onDone }: { onDone: () => void }) {
  const side = helpSide();
  const flow = useOptionalFlow();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { device } = usePrototype();
  const state = useHelpState();
  const explaining = useExplainerMode();
  const beginTour = useBeginTour();
  const [query, setQuery] = useState('');

  const tour = tourFor(side, flow?.step.code, params);
  const guide = GUIDES[side];
  const done = guide.filter((g) => guideDone(g, state)).length;
  const unseen = newsFor(side).filter((n) => !state.seen.includes(n.id)).length;
  const articles = side === 'pro' ? proHelpArticles : helpArticles;
  const q = query.trim().toLowerCase();
  const results = q ? articles.filter((a) => `${a.title} ${a.description}`.toLowerCase().includes(q)) : [];
  const center = helpCenterPath(side);

  const go = (to: string) => {
    onDone();
    navigate(to);
  };
  const open = (d: Parameters<typeof openHelpDialog>[0]) => {
    onDone();
    // The pop-up gives focus back to whatever had it when it opened: the Help button, not this menu (it's gone by then)
    document.querySelector<HTMLElement>('[data-help-trigger]')?.focus({ preventScroll: true });
    openHelpDialog(d);
  };

  const item = (o: { icon: IconName; label: string; detail?: string; aside?: ReactNode; onClick: () => void; role?: 'switch'; checked?: boolean }) => (
    <button
      key={o.label}
      type="button"
      data-help-item
      role={o.role}
      aria-checked={o.role ? o.checked : undefined}
      className="hc-account-menu__item hc-account-menu__item--plain hc-help-menu__item"
      onClick={o.onClick}
    >
      <Icon name={o.icon} size={20} />
      <span className="hc-account-menu__text">
        <span className="hc-account-menu__name">{o.label}</span>
        {o.detail && <span className="hc-account-menu__detail">{o.detail}</span>}
      </span>
      {o.aside}
    </button>
  );
  const group = (label: string, items: ReactNode[]) => (
    <div role="group" aria-label={label}>
      <p className="hc-account-menu__label" aria-hidden>
        {label}
      </p>
      {items}
    </div>
  );

  return (
    <>
      <div className="hc-help-menu__search">
        <Input type="search" label="Search help" hideLabel placeholder="Search help articles" value={query} onValueChange={setQuery} />
      </div>
      {q ? (
        <div role="group" aria-label="Matching articles" className="hc-help-menu__results">
          <p className="hc-account-menu__label" aria-live="polite">
            {results.length === 0 ? 'No articles match' : results.length === 1 ? '1 article' : `${results.length} articles`}
          </p>
          {results.slice(0, 4).map((a) =>
            item({ icon: 'document', label: a.title, detail: a.description, onClick: () => go(`${center}?read=${encodeURIComponent(a.title)}`) }),
          )}
          {results.length > 4 && item({ icon: 'search', label: `See all ${results.length}`, onClick: () => go(`${center}?q=${encodeURIComponent(query.trim())}`) })}
          {results.length === 0 && item({ icon: 'chat', label: 'Ask our team instead', detail: 'Chat with Support', onClick: () => open('chat') })}
          <div className="hc-account-menu__divider" role="separator" />
        </div>
      ) : null}
      {group('Learn', [
        tour
          ? item({
              icon: 'tour',
              label: 'Tour This Page',
              aside: state.toursDone.includes(tour.id) ? <Icon name="check" size={16} className="hc-help-menu__done" label="Done" /> : undefined,
              onClick: () => {
                onDone();
                beginTour(tour.id);
              },
            })
          : item({ icon: 'tour', label: 'Take a Tour', detail: 'Pick a page to learn', onClick: () => open('tours') }),
        item({
          icon: 'checklist',
          label: 'Getting Started',
          aside: (
            <span className="hc-help-menu__count">
              {done} of {guide.length}
            </span>
          ),
          onClick: () => open('guide'),
        }),
        item({
          icon: 'sparkle',
          label: 'What’s New',
          aside: unseen > 0 ? <span className="hc-account-menu__news">{unseen} new</span> : undefined,
          onClick: () => open('whats-new'),
        }),
        // Review change: the Resource Hub (C96): guides, DIY steps and videos (not for pros yet)
        side !== 'pro' && item({ icon: 'school', label: 'Resource Hub', onClick: () => go(screenPath('C96', side)) }),
        item({
          icon: 'visibility',
          label: 'Explainer Mode',
          role: 'switch',
          checked: explaining,
          aside: (
            <span className={['hc-account-menu__switch', explaining && 'is-on'].filter(Boolean).join(' ')} aria-hidden>
              <span />
            </span>
          ),
          // The menu stays open, as in the account menu
          onClick: () => setExplainerMode(!explaining),
        }),
      ])}
      {group('Get Help', [
        item({ icon: 'read', label: 'Help Center', detail: 'Articles and ways to reach us', onClick: () => go(center) }),
        item({ icon: 'chat', label: 'Chat with Support', detail: 'A person replies in about 5 minutes', onClick: () => open('chat') }),
        side !== 'pro' && item({ icon: 'agent', label: 'Ask the Agent', detail: 'Answers right away', onClick: () => go(screenPath('C09', side)) }),
        device === 'web' && item({ icon: 'keyboard', label: 'Keyboard Shortcuts', aside: <kbd className="hc-help-kbd">?</kbd>, onClick: () => open('shortcuts') }),
      ])}
      {group('Tell Us', [
        item({ icon: 'bug', label: 'Report a Problem', onClick: () => open('report') }),
        item({ icon: 'lightbulb', label: 'Send Feedback', onClick: () => open('feedback') }),
      ])}
      <div className="hc-help-menu__foot">
        {/* Review change: the property page's Report Emergency button; it asks which property first (EmergencyDialog).
            Not for pros, nor landlords, who have no emergency flow yet (navPaths emergencyDisabled) */}
        {side !== 'pro' && !emergencyDisabled[side] && (
          <Button variant="secondary" size="small" leadingIcon="warning" data-help-item className="hc-emergency-button hc-help-menu__emergency" onClick={() => open('emergency')}>
            Report Emergency
          </Button>
        )}
        <p className="hc-small hc-muted hc-help-menu__status">
          <span className="hc-help-menu__status-dot" aria-hidden />
          All systems working
        </p>
      </div>
    </>
  );
}

/** Arrow keys move through the search box and the menu's buttons; Escape closes it */
function menuKeys(menu: HTMLElement | null, close: () => void) {
  return (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      return close();
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(menu?.querySelectorAll<HTMLElement>('.hc-help-menu__search input, [data-help-item]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    e.preventDefault();
  };
}

/** A red dot on the Help button while there's news you haven't seen */
function useUnseen() {
  const state = useHelpState();
  return newsFor(helpSide()).some((n) => !state.seen.includes(n.id));
}

/**
 * Web: the Help button in the side menu, and its menu. `icon`: the homeowner, landlord and tenant menu's icon button
 * (bottom row); `footer`: the pro menu's Help row.
 */
export function HelpMenuButton({ variant = 'icon', active = false }: { variant?: 'icon' | 'footer'; active?: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; bottom: number; maxHeight: number } | null>(null);
  const unseen = useUnseen();

  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const place = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (r) setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 316)), bottom: window.innerHeight - r.top + 8, maxHeight: r.top - 16 });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menu.current?.contains(t) || trigger.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // Focus starts in the search box
  useEffect(() => {
    if (pos) menu.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true });
  }, [pos]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const shared = {
    ref: trigger,
    type: 'button' as const,
    onClick: () => setOpen((o) => !o),
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': open,
    'aria-current': active ? ('page' as const) : undefined,
    'data-help-trigger': true,
  };
  const dot = unseen && <span className="hc-help-trigger__dot" aria-hidden />;
  return (
    <>
      {variant === 'icon' ? (
        <button {...shared} className={['hc-side-nav__toggle hc-help-trigger', (active || open) && 'is-active'].filter(Boolean).join(' ')} aria-label={unseen ? 'Help, something new' : 'Help'} data-tip="Help">
          <Icon name="help" size={20} />
          {dot}
        </button>
      ) : (
        <button
          {...shared}
          className={['hc-side-nav__item hc-side-nav__footer-item hc-side-nav__footer-item--default hc-help-trigger', (active || open) && 'hc-side-nav__item--active'].filter(Boolean).join(' ')}
        >
          <span className="hc-help-trigger__icon">
            <Icon name="help" size={24} />
            {dot}
          </span>
          <span className="hc-side-nav__label">Help</span>
        </button>
      )}
      {open &&
        createPortal(
          <div
            ref={menu}
            className="hc-account-menu hc-account-menu--dropdown hc-help-menu"
            role="dialog"
            aria-label="Help"
            style={pos ? { left: pos.left, top: 'auto', bottom: pos.bottom, maxHeight: pos.maxHeight } : { visibility: 'hidden' }}
            onKeyDown={menuKeys(menu.current, close)}
          >
            <HelpMenuContent onDone={() => setOpen(false)} />
          </div>,
          document.body,
        )}
    </>
  );
}

/** Phone: the Help row on the Account tab; it opens the menu as a bottom sheet */
export function HelpRow() {
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  const unseen = useUnseen();
  useEffect(() => {
    if (open) sheet.current?.querySelector<HTMLElement>('[data-help-item]')?.focus({ preventScroll: true });
  }, [open]);
  const close = () => {
    setOpen(false);
    row.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <button ref={row} type="button" className="hc-help-row" onClick={() => setOpen(true)} aria-haspopup="dialog" data-help-trigger>
        <span className="hc-help-row__icon" aria-hidden>
          <Icon name="help" size={20} />
          {unseen && <span className="hc-help-trigger__dot" />}
        </span>
        <span className="hc-help-row__text">
          <span className="hc-medium-semibold">Help</span>
          <span className="hc-small hc-muted">Tours, guides, articles and support</span>
        </span>
        <Icon name="arrow-back" size={20} className="hc-help-row__go" />
      </button>
      {open && (
        <div className="hc-account-sheet">
          <div className="hc-account-sheet__scrim" onClick={() => setOpen(false)} aria-hidden />
          <div ref={sheet} className="hc-account-sheet__panel hc-account-menu hc-help-menu hc-help-menu--sheet" role="dialog" aria-label="Help" onKeyDown={menuKeys(sheet.current, close)}>
            <span className="hc-account-sheet__grabber" aria-hidden />
            <HelpMenuContent onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- The pop-ups ---------------- */

const closeDialog = () => openHelpDialog(null);
const parseFiles = (v: string): Parameters<typeof AttachmentsEditor>[0]['value'] => {
  try {
    return v ? JSON.parse(v) : [];
  } catch {
    return [];
  }
};

function ReportDialog({ side }: { side: HelpSide }) {
  const me = useMyAccounts();
  const { device } = usePrototype();
  const [page] = useState(() => currentPage(device));
  return (
    <FormDialog
      title="Report a Problem"
      description="Tell us what went wrong. A person on our support team reads every report."
      width="wide"
      countsAsEdit={false}
      fields={[
        {
          key: 'kind',
          label: 'What kind of problem',
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <div className="hc-help-field">
                <span className="hc-input__label">What kind of problem</span>
                <Segments label="What kind of problem" options={PROBLEM_KINDS.map((k) => ({ id: k, label: k }))} isOn={(x) => value === x} onPick={onChange} className="hc-help-kinds" />
              </div>
            ),
          },
        },
        {
          key: 'text',
          label: 'What happened',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error) => (
              <Input
                type="multiline"
                label="What happened"
                required
                rows={4}
                placeholder="What you were doing, what you expected, and what happened instead"
                value={value}
                onValueChange={onChange}
                error={error}
              />
            ),
          },
        },
        {
          key: 'files',
          label: 'Screenshots or files',
          optional: true,
          field: { kind: 'custom', render: (value, onChange) => <AttachmentsEditor label="Screenshots or files" value={parseFiles(value)} onChange={(a) => onChange(a.length ? JSON.stringify(a) : '')} /> },
        },
        {
          key: 'page',
          label: 'Include this page',
          optional: true,
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <Checkbox
                label={
                  <>
                    Include this page’s details <span className="hc-muted">({page.name} · {page.device})</span>
                  </>
                }
                checked={value !== 'no'}
                onChange={(e) => onChange(e.target.checked ? 'yes' : 'no')}
              />
            ),
          },
        },
      ]}
      values={{ kind: PROBLEM_KINDS[0], text: '', files: '', page: 'yes' }}
      submitLabel="Send Report"
      after={<p className="hc-small hc-muted">We’ll reply to {me.email} within 1 business day.</p>}
      onSave={(v) => {
        const r = sendReport({
          kind: v.kind as (typeof PROBLEM_KINDS)[number],
          text: v.text.trim(),
          page: v.page === 'no' ? undefined : page,
          files: parseFiles(v.files).map((f) => f.name),
          side,
          name: me.personName,
          email: me.email,
        });
        showSent({ kind: 'report', id: r.id });
      }}
      onCancel={closeDialog}
    />
  );
}

function FeedbackDialog() {
  const { device } = usePrototype();
  const [page] = useState(() => currentPage(device));
  return (
    <FormDialog
      title="Send Feedback"
      description="Ideas, things you like, things that confuse you. The team that builds HouseCue reads all of it."
      width="wide"
      countsAsEdit={false}
      fields={[
        {
          key: 'kind',
          label: 'What’s it about',
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <div className="hc-help-field">
                <span className="hc-input__label">What’s it about</span>
                <Segments label="What’s it about" options={FEEDBACK_KINDS.map((k) => ({ id: k, label: k }))} isOn={(x) => value === x} onPick={onChange} className="hc-help-kinds" />
              </div>
            ),
          },
        },
        {
          key: 'text',
          label: 'Your feedback',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error) => (
              <Input type="multiline" label="Your feedback" required rows={4} placeholder="Tell us in your own words" value={value} onValueChange={onChange} error={error} />
            ),
          },
        },
        {
          key: 'contact',
          label: 'You can contact me about this',
          optional: true,
          field: {
            kind: 'custom',
            render: (value, onChange) => <Checkbox label="You can contact me about this" checked={value !== 'no'} onChange={(e) => onChange(e.target.checked ? 'yes' : 'no')} />,
          },
        },
      ]}
      values={{ kind: FEEDBACK_KINDS[0], text: '', contact: 'yes' }}
      submitLabel="Send Feedback"
      onSave={(v) => {
        sendFeedback({ kind: v.kind as (typeof FEEDBACK_KINDS)[number], text: v.text.trim(), contact: v.contact !== 'no', page: page.name });
        showSent({ kind: 'feedback' });
      }}
      onCancel={closeDialog}
    />
  );
}

/** The thank-you after a report (with its number) or feedback */
function SentDialog({ sent }: { sent: NonNullable<ReturnType<typeof useHelpUi>['sent']> }) {
  const me = useMyAccounts();
  const done = () => showSent(undefined);
  return (
    <FormDialog
      title={sent.kind === 'report' ? 'Report Sent' : 'Thanks for Your Feedback'}
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel="Done"
      cancelLabel={null}
      onSave={done}
      onCancel={done}
    >
      <div className="hc-help-sent">
        <span className="hc-help-sent__icon" aria-hidden>
          <Icon name="success" size={28} />
        </span>
        {sent.kind === 'report' ? (
          <p className="hc-medium">
            Report <span className="hc-medium-semibold">#{sent.id}</span> is with our support team. We’ll email you at {me.email} within 1
            business day. Need help sooner?{' '}
            <Button variant="link" onClick={() => openHelpDialog('chat')}>
              Chat with us
            </Button>
          </p>
        ) : (
          <p className="hc-medium">It’s gone to the team that builds HouseCue. Thank you for helping make it better.</p>
        )}
      </div>
    </FormDialog>
  );
}

function GuideDialog({ side }: { side: HelpSide }) {
  const state = useHelpState();
  const navigate = useNavigate();
  const beginTour = useBeginTour();
  const guide = GUIDES[side];
  const done = guide.filter((g) => guideDone(g, state)).length;
  return (
    <FormDialog
      title="Getting Started"
      description={done === guide.length ? 'You’ve seen it all. Open any step again, or start over.' : 'A few pages worth knowing. Each step ticks off once you’ve opened it.'}
      fields={[]}
      values={{}}
      width="wide"
      countsAsEdit={false}
      submitLabel="Done"
      cancelLabel={null}
      onSave={closeDialog}
      onCancel={closeDialog}
    >
      <div className="hc-help-progress">
        <span className="hc-small-semibold">
          {done} of {guide.length} done
        </span>
        <span className="hc-help-progress__bar" role="progressbar" aria-label="Getting Started" aria-valuemin={0} aria-valuemax={guide.length} aria-valuenow={done}>
          <span style={{ width: `${(done / guide.length) * 100}%` }} />
        </span>
        {done > 0 && (
          <Button variant="tertiary" size="small" onClick={resetGuide}>
            Start Over
          </Button>
        )}
      </div>
      <ol className="hc-help-guide">
        {guide.map((g, i) => {
          const isDone = guideDone(g, state);
          return (
            <li key={g.id} className={isDone ? 'is-done' : undefined}>
              <span className="hc-help-guide__mark" aria-hidden>
                {isDone ? <Icon name="check" size={16} /> : i + 1}
              </span>
              <span className="hc-help-guide__text">
                <span className="hc-medium-semibold">
                  {g.title}
                  {isDone && <span className="hc-visually-hidden"> (done)</span>}
                </span>
                <span className="hc-small hc-muted">{g.text}</span>
              </span>
              <span className="hc-help-guide__actions">
                {g.tour && (
                  <Button variant="tertiary" size="small" leadingIcon="tour" aria-label={`Tour: ${g.title}`} onClick={() => beginTour(g.tour!)}>
                    Tour
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="small"
                  aria-label={`Open: ${g.title}`}
                  onClick={() => {
                    closeDialog();
                    navigate(screenPath(g.code, side) + (g.search ?? ''));
                  }}
                >
                  Open
                </Button>
              </span>
            </li>
          );
        })}
      </ol>
    </FormDialog>
  );
}

function WhatsNewDialog({ side }: { side: HelpSide }) {
  const state = useHelpState();
  const news = newsFor(side);
  // "New" stays on what was new when it opened; it's all seen once it closes
  const [fresh] = useState(() => news.filter((n) => !state.seen.includes(n.id)).map((n) => n.id));
  const close = () => {
    markSeen(news.map((n) => n.id));
    closeDialog();
  };
  return (
    <FormDialog title="What’s New" fields={[]} values={{}} width="wide" countsAsEdit={false} submitLabel="Done" cancelLabel={null} onSave={close} onCancel={close}>
      <ol className="hc-help-news">
        {news.map((n) => (
          <li key={n.id}>
            <span className="hc-small hc-muted">{n.date}</span>
            <span className="hc-help-news__title">
              <span className="hc-medium-semibold">{n.title}</span>
              {fresh.includes(n.id) && <StatusPill label="New" tone="info" />}
            </span>
            <span className="hc-medium">{n.text}</span>
          </li>
        ))}
      </ol>
    </FormDialog>
  );
}

function ToursDialog({ side }: { side: HelpSide }) {
  const state = useHelpState();
  const beginTour = useBeginTour();
  return (
    <FormDialog
      title="Take a Tour"
      description="Pick a page. We’ll open it and walk you through it."
      fields={[]}
      values={{}}
      width="wide"
      countsAsEdit={false}
      submitLabel="Close"
      cancelLabel={null}
      onSave={closeDialog}
      onCancel={closeDialog}
    >
      <ul className="hc-help-tours">
        {toursFor(side).map((t) => (
          <li key={t.id}>
            <span className="hc-help-tours__icon" aria-hidden>
              <Icon name="tour" size={20} />
            </span>
            <span className="hc-help-guide__text">
              <span className="hc-medium-semibold">{t.name}</span>
              <span className="hc-small hc-muted">{t.summary}</span>
            </span>
            {state.toursDone.includes(t.id) && <StatusPill label="Done" tone="success" />}
            <Button variant="secondary" size="small" aria-label={`Start the ${t.name} tour`} onClick={() => beginTour(t.id)}>
              Start
            </Button>
          </li>
        ))}
      </ul>
    </FormDialog>
  );
}

/** Review change: Report Emergency from the Help menu: first, which property (the current one picked), then Report opens
 * the emergency request (C22) for it. A homeowner picks from their active properties, a tenant has their rental. */
function EmergencyDialog({ side }: { side: HelpSide }) {
  const navigate = useNavigate();
  const { home, activeHomes, setHomeId } = useCurrentHome();
  const fresh = isNewUser('homeowner');
  const places =
    side === 'tenant'
      ? [{ id: 'roosevelt-a', name: '1418 E Roosevelt St, Unit A', where: 'Phoenix 85006 · your rental' }]
      : side === 'landlord'
        ? portfolioProperties.map((p) => ({ id: p.id, name: p.short, where: `${p.city} ${p.zip}` }))
        : activeHomes.map((h) => ({ id: h.id, name: propertyName(fresh, h), where: `${h.city} ${h.zip}` }));
  const start = places.find((p) => p.id === home.id)?.id ?? places[0]?.id ?? '';
  return (
    <FormDialog
      title="Report an Emergency"
      description="Which property is it at? Next, tell us what’s happening and we’ll find a 24/7 pro."
      countsAsEdit={false}
      submitLabel="Report"
      fields={[
        {
          key: 'home',
          label: 'Property',
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <fieldset className="hc-help-places">
                <legend className="hc-visually-hidden">Property</legend>
                {places.map((p) => (
                  <Radio
                    key={p.id}
                    name="hc-help-emergency-home"
                    checked={value === p.id}
                    onChange={() => onChange(p.id)}
                    label={
                      <span className="hc-help-places__label">
                        <span className="hc-medium-semibold">{p.name}</span>
                        <span className="hc-small hc-muted">{p.where}</span>
                      </span>
                    }
                  />
                ))}
              </fieldset>
            ),
          },
        },
      ]}
      values={{ home: start }}
      onSave={(v) => {
        if (side === 'homeowner' && v.home) setHomeId(v.home);
        closeDialog();
        navigate(screenPath('C22', side));
      }}
      onCancel={closeDialog}
    />
  );
}

function ShortcutsDialog() {
  return (
    <FormDialog title="Keyboard Shortcuts" fields={[]} values={{}} countsAsEdit={false} submitLabel="Done" cancelLabel={null} onSave={closeDialog} onCancel={closeDialog}>
      <dl className="hc-help-keys">
        {SHORTCUTS.map((s) => (
          <div key={s.what}>
            <dt>
              {s.keys.map((k, i) => (
                <span key={k}>
                  {i > 0 && <span className="hc-muted"> + </span>}
                  <kbd className="hc-help-kbd">{k}</kbd>
                </span>
              ))}
            </dt>
            <dd className="hc-medium">{s.what}</dd>
          </div>
        ))}
      </dl>
    </FormDialog>
  );
}

/* ---------------- The host, in every page ---------------- */

/** Draws the Help pop-ups and the tour; ticks Getting Started steps; ? and / on the web */
export function HelpHost() {
  const ui = useHelpUi();
  const side = helpSide();
  const flow = useOptionalFlow();
  const { search } = useLocation();
  const { device } = usePrototype();
  const code = flow?.step.code;

  // Opening a page ticks its Getting Started step
  useEffect(() => {
    const params = new URLSearchParams(search);
    for (const g of GUIDES[side]) if (g.code === code && (g.match?.(params) ?? true)) markVisited(g.id);
  }, [side, code, search]);

  // A tour ends when you sign out or switch to a side it isn't for
  useEffect(() => {
    if (ui.tour && !TOURS.find((t) => t.id === ui.tour!.id)?.sides.includes(side)) endTour();
  }, [ui.tour, side]);

  useEffect(() => {
    if (device !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('.hc-edit-dialog, .hc-tour, .hc-help-menu')) return;
      if (e.key === '?') {
        e.preventDefault();
        openHelpDialog('shortcuts');
      } else if (e.key === '/') {
        const box = document.querySelector<HTMLInputElement>('.hc-side-search__input');
        if (box && box.getClientRects().length) {
          e.preventDefault();
          box.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [device]);

  const tour = ui.tour && TOURS.find((t) => t.id === ui.tour!.id);
  return (
    <>
      {tour && ui.tour && <TourOverlay key={tour.id} tour={tour} step={ui.tour.step} />}
      {ui.dialog === 'report' && <ReportDialog side={side} />}
      {ui.dialog === 'feedback' && <FeedbackDialog />}
      {ui.dialog === 'guide' && <GuideDialog side={side} />}
      {ui.dialog === 'whats-new' && <WhatsNewDialog side={side} />}
      {ui.dialog === 'tours' && <ToursDialog side={side} />}
      {ui.dialog === 'shortcuts' && <ShortcutsDialog />}
      {ui.dialog === 'emergency' && <EmergencyDialog side={side} />}
      {ui.dialog === 'chat' && (
        <SupportChatDialog ticket="T-20461" topic={`Help with ${currentPage(device).name}`} urgent={false} onClose={closeDialog} />
      )}
      {ui.sent && <SentDialog sent={ui.sent} />}
    </>
  );
}
