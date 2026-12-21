import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { Select } from '../../components/Select/Select';
import { Switch } from '../../components/Switch/Switch';
import { setSignedInAs, type SignedInAs } from './accounts';
import { setAgentPaused, useAgentPaused } from './agentPaused';
import { setConnectFail, useConnectFailSwitch } from './connectFail';
import { setDemoUserKind, useDemoRole, useDemoUserKind, type DemoUserKind } from './demoUser';
import { NEW_USER_LABEL, useNewUser } from './newUser';
import { useOptionalFlow } from './flow';
import { getActiveUser, screenPath } from './journeys';
import { NewPagesList } from './newScreens';
import { setPageLoading, usePageLoadingSetting } from './pageLoading';
import { usePrototype } from './PrototypeContext';
import { ProfileDialog } from './ProfileDialog';
import { PRESETS, deleteProfile, describeProfile, getCurrentProfile, openProfile, profileLink, useSavedProfiles } from './profiles';

/** Review change: the demo accounts on the shortcuts panel, always listed in this order (Homeowner first, then Landlord
 *  and Tenant; review change); each opens its own sign in */
const DEMO_ACCOUNTS: { label: string; who: SignedInAs | 'tenant' }[] = [
  { label: 'Homeowner Demo', who: 'homeowner' },
  { label: 'Landlord Demo', who: 'landlord' },
  // Review change: the tenant demo (Marvin Berry, 812 S 4th Ave); its sign in opens the tenant's Home
  { label: 'Tenant Demo', who: 'tenant' },
  // The pro demo (Jordan Diaz, Copperwick Pipe Co.); its sign in opens the pro's Today (V08)
  { label: 'Pro Demo', who: 'pro' },
];
/**
 * Review change: the panel shows the demo accounts' fill-ins as "Current <role>", like the Who uses HouseCue cards (was
 * "<Role> Demo"). Screens still offer them under "<Role> Demo" (useDemoActions); only the button text changes.
 */
const CURRENT_LABEL: Record<SignedInAs | 'tenant', string> = {
  homeowner: 'Current homeowner',
  landlord: 'Current landlord',
  tenant: 'Current tenant',
  pro: 'Current pro',
};
/** Every user button's label: the four new users (prototype/newUser.ts) and the four demo accounts */
const USER_LABELS = [...DEMO_ACCOUNTS.map((a) => a.label), ...DEMO_ACCOUNTS.map((a) => NEW_USER_LABEL[a.who])];

/**
 * Review change: the one shortcut on a code step (sign in's "Enter the 6-digit code"): fills in the code (the page's Verify signs in). While
 * a screen offers it, the demo account buttons are shown disabled, so this is the one button to use.
 */
// Review change: renamed from Verify code, which didn't read as the code button
export const VERIFY_CODE = 'Fill in 6-digit code';

/** Review change: every button on the shortcuts panel looks like Homeowner Demo (primary, default size, full width) */
// Review change: the panel's buttons are the small size (36px), to fit more in the menu
const PANEL_BUTTON = { fullWidth: true, size: 'small' } as const;

/**
 * Sun (light mode) / moon (dark mode) for the Dark mode switch, Material "light_mode" / "dark_mode" shapes (the HC
 * icon set has neither). Both are drawn; CSS turns and fades between them when the theme changes. Prototype chrome only.
 */
/**
 * Review change: the Phone view switch's icon shows the current view: a desktop when off (web), a phone when on. On
 * switching, the outgoing one turns a quarter and fades while the incoming one turns into place, like the sun / moon.
 * The desktop is a Material "desktop" glyph (the HC icon set has none), inline like the sun and moon.
 */
function DeviceIcon({ phone }: { phone: boolean }) {
  return (
    <span
      className={`hc-proto-demo__icon hc-proto-demo__swap-icon hc-proto-demo__device-icon${phone ? ' is-phone' : ''}`}
      title={phone ? 'Phone view' : 'Desktop view'}
      aria-hidden
    >
      <span className="hc-proto-demo__desktop">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h7v2H8v2h8v-2h-3v-2h7c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2Zm0 14H4V4h16v12Z"
            fill="currentColor"
          />
        </svg>
      </span>
      <Icon name="phone" size={20} className="hc-proto-demo__phone" />
    </span>
  );
}

/**
 * Review change: the Agent paused switch's icon shows the agent's state: the chat bubble while it runs, a pause sign
 * when paused. On switching, the bubble shrinks away as the pause pops in (and back). The pause is a Material
 * "pause_circle" glyph (the HC icon set has none), inline like the desktop.
 */
function AgentIcon({ paused }: { paused: boolean }) {
  return (
    <span
      className={`hc-proto-demo__icon hc-proto-demo__swap-icon hc-proto-demo__agent-icon${paused ? ' is-paused' : ''}`}
      title={paused ? 'Agent paused' : 'Agent on'}
      aria-hidden
    >
      <Icon name="chat" size={20} className="hc-proto-demo__chat" />
      <span className="hc-proto-demo__pause">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M9 16h2V8H9v8Zm4 0h2V8h-2v8Zm-1-14C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Z"
            fill="currentColor"
          />
        </svg>
      </span>
    </span>
  );
}

/**
 * Review change: the Connections fail switch's error icon shakes when switched on (connecting now fails) and settles
 * with a small pop when switched off. Only after a switch: opening the menu doesn't set it off.
 */
function FailIcon({ on }: { on: boolean }) {
  const initial = useRef(on);
  const [switched, setSwitched] = useState(false);
  useEffect(() => {
    if (on !== initial.current) setSwitched(true);
  }, [on]);
  const motion = switched ? (on ? ' is-on' : ' is-off') : '';
  return (
    <span className={`hc-proto-demo__icon hc-proto-demo__fail-icon${motion}`} aria-hidden>
      <Icon name="error" size={20} />
    </span>
  );
}

function ThemeIcon({ dark }: { dark: boolean }) {
  return (
    <span className={`hc-proto-demo__icon hc-proto-demo__theme-icon${dark ? ' is-dark' : ''}`} title={dark ? 'Dark mode' : 'Light mode'} aria-hidden>
      <svg className="hc-proto-demo__sun" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5ZM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1Zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1ZM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1Zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1ZM5.99 4.58a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58Zm12.37 12.37a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 0 0 0-1.41l-1.06-1.06Zm1.06-10.96a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06ZM7.05 18.36a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06Z"
          fill="currentColor"
        />
      </svg>
      <svg className="hc-proto-demo__moon" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

/** A shortcut a screen offers on the demo card, e.g. "Use demo code" or "Accept required agreements" */
type DemoAction = { label: string; onClick: () => void };

type Ctx = { ref: MutableRefObject<DemoAction[]>; setKey: (k: string) => void };
const DemoCtx = createContext<Ctx | null>(null);

/**
 * Wraps a journey step: shows the demo card on every step and lets the screen add its own shortcuts.
 * The card is prototype-only (not in Figma), modelled on hub360's "Use demo account".
 */
/** Review change: the account kinds, for "Signed in as" */
const ROLE_LABEL: Record<string, string> = { homeowner: 'Homeowner', landlord: 'Landlord', tenant: 'Tenant', pro: 'Pro' };

export function DemoProvider({ children }: { children: ReactNode }) {
  const ref = useRef<DemoAction[]>([]);
  const [key, setKey] = useState('');
  const value = useMemo(() => ({ ref, setKey }), []);
  return (
    <DemoCtx.Provider value={value}>
      {children}
      <DemoCard actionsRef={ref} labels={key ? key.split('\n') : []} />
    </DemoCtx.Provider>
  );
}

/**
 * Adds this screen's shortcuts to the demo card. Pass the current actions on every render; the card always calls
 * the latest handlers, and only re-renders when the labels change.
 */
export function useDemoActions(actions: DemoAction[]) {
  const ctx = useContext(DemoCtx);
  const key = actions.map((a) => a.label).join('\n');
  useLayoutEffect(() => {
    if (ctx) ctx.ref.current = actions;
  });
  useEffect(() => {
    if (!ctx) return;
    ctx.setKey(key);
    // Only clear the labels: the layout effect above has already stored the new handlers, and clearing the ref
    // here would wipe them (passive cleanups run after layout effects). With no labels no buttons render.
    return () => ctx.setKey('');
  }, [ctx, key]);
}

/**
 * The card (review change): a floating panel you can drag anywhere by its header, with × to close it; when closed, a
 * small tab hanging from the top right corner brings it back (review change: was the left edge). Open/closed and where you left it are remembered for the session.
 * "Homeowner Demo" (was Use Demo Account) shows on steps that offer a shortcut; the Dark mode switch is always there; "Connections fail"
 * shows on screens that connect something (connectFail.ts). All buttons share one style. (Review change: the invite
 * buttons were removed; invites now show on Choose an account.)
 * Rendered into <body> so it floats over the page (and beside the phone frame on mobile).
 */
type Pos = { x: number; y: number };

function read<T>(key: string, fallback: T): T {
  try {
    const v = sessionStorage.getItem(key);
    return v == null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, v: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
}

/** Review change: open the panel from elsewhere (the Who uses HouseCue buttons do, so its fill-ins are in view) */
const openListeners = new Set<() => void>();
export function showShortcuts() {
  write('hc-proto-demo-open', true);
  openListeners.forEach((listener) => listener());
}

/** Keep the panel fully on screen */
function clamp(p: Pos, el: HTMLElement | null): Pos {
  const w = el?.offsetWidth ?? 288;
  const h = el?.offsetHeight ?? 200;
  return {
    x: Math.min(Math.max(8, p.x), Math.max(8, window.innerWidth - w - 8)),
    y: Math.min(Math.max(8, p.y), Math.max(8, window.innerHeight - h - 8)),
  };
}

/**
 * Pages that are always signed out: the landing page (C39), sign in (C02), the account deletion request (X10), the pro
 * landing page (V27) and sign-up's first step (V01), and pro pages reached from a texted or emailed link with no app:
 * the web quote form (V30), web job page (V47), web payout setup (V48), claim your profile (V29) and account recovery (V51)
 */
// Review change: the support console's staff sign-in and policy acknowledgement (SS01, SS19) too, and the admin
// console's first super-admin bootstrap (AD29)
const SIGNED_OUT_CODES = ['C39', 'C02', 'X10', 'V27', 'V01', 'V30', 'V47', 'V48', 'V29', 'V51', 'SS01', 'SS19', 'AD29'];

function DemoCard({ actionsRef, labels }: { actionsRef: MutableRefObject<DemoAction[]>; labels: string[] }) {
  const { device, theme, setTheme, setDevice } = usePrototype();
  const navigate = useNavigate();
  // Review change: Sign out is disabled on every signed-out page: the landing page (C39, incl. How it works / For
  // Pros), sign in (C02), the top bar's Membership and Help (C28 / C32 ?visitor=1) and the public account deletion
  // request (X10)
  const code = useOptionalFlow()?.step.code;
  const { search } = useLocation();
  const codeStep = labels.includes(VERIFY_CODE);
  const query = new URLSearchParams(search);
  const signedOut =
    SIGNED_OUT_CODES.includes(code ?? '') ||
    ((code === 'C28' || code === 'C32') && query.get('visitor') === '1') ||
    // A pro's deleted-account confirmation (V56 ?deleted=1)
    (code === 'V56' && query.get('deleted') === '1');
  const failSwitch = useConnectFailSwitch();
  // Review change: the kind of account you're signed in as (it was a note under Account in the side menu)
  const newUser = useNewUser();
  const role = getActiveUser();
  const signedInAs = newUser === role ? NEW_USER_LABEL[newUser] : ROLE_LABEL[role];
  const agentPaused = useAgentPaused();
  const pageLoading = usePageLoadingSetting();
  const demoUser = useDemoUserKind();
  const pickedRole = useDemoRole();
  // The user fill-ins this page offers (none on a code step: Fill in 6-digit code is the one to use there), as the
  // panel's user buttons ran them: the page's own New label (sign in lists all eight), else "<Role> Demo" under the
  // label of the group used last
  const fillIns = codeStep
    ? []
    : (['new', 'current'] as DemoUserKind[]).flatMap((kind) =>
        DEMO_ACCOUNTS.flatMap((account) => {
          // Review change: only the user picked in the Who uses HouseCue pop-up (New or Current <role>), once one is
          if (pickedRole && (account.who !== pickedRole || kind !== demoUser)) return [];
          const label = kind === 'new' ? NEW_USER_LABEL[account.who] : account.label;
          const own = labels.includes(NEW_USER_LABEL[account.who]);
          const i = own ? labels.indexOf(label) : demoUser === kind ? labels.indexOf(account.label) : -1;
          const text = kind === 'new' ? label : CURRENT_LABEL[account.who];
          return i >= 0 ? [{ label, text, kind, i }] : [];
        }),
      );
  const otherShortcuts = labels.flatMap((label, i) => (USER_LABELS.includes(label) ? [] : [{ label, i }]));
  const [open, setOpenState] = useState<boolean>(() => read('hc-proto-demo-open', true));
  // Review change: test profiles (profiles.ts): the one this tab opened, the saved ones, Create New Profile
  const savedProfiles = useSavedProfiles();
  const profile = getCurrentProfile();
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const profiles = [...PRESETS, ...savedProfiles];
  const savedCurrent = profile && savedProfiles.some((s) => s.id === profile.id);
  const copyLink = () => {
    if (!profile) return;
    navigator.clipboard?.writeText(profileLink(profile)).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      },
      () => window.prompt('Copy this link', profileLink(profile)),
    );
  };
  const [pos, setPos] = useState<Pos | null>(() => read<Pos | null>('hc-proto-demo-pos', null));
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    const listener = () => setOpenState(true);
    openListeners.add(listener);
    return () => {
      openListeners.delete(listener);
    };
  }, []);

  const setOpen = (next: boolean) => {
    setOpenState(next);
    write('hc-proto-demo-open', next);
  };

  // A spot saved in a wider window may be off screen here: pull it back in when the panel shows
  useLayoutEffect(() => {
    if (open) setPos((p) => (p ? clamp(p, panel.current) : p));
  }, [open]);

  // Stay on screen when the window shrinks
  useEffect(() => {
    const onResize = () => setPos((p) => (p ? clamp(p, panel.current) : p));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return; // the × isn't a drag handle
    const r = panel.current?.getBoundingClientRect();
    if (!r) return;
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    setPos(clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy }, panel.current));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setPos((p) => {
      write('hc-proto-demo-pos', p);
      return p;
    });
  };

  if (!open) {
    return createPortal(
      <button
        type="button"
        className={`hc-proto-demo__tab hc-proto-demo__tab--${device}`}
        onClick={() => setOpen(true)}
        aria-label="Show prototype shortcuts"
        title="Show prototype shortcuts"
      >
        <Icon name="account" size={20} />
      </button>,
      document.body,
    );
  }

  return createPortal(
    <aside
      ref={panel}
      className={`hc-proto-demo hc-proto-demo--${device}${pos ? ' is-placed' : ''}`}
      style={pos ? { left: pos.x, top: pos.y } : undefined}
      aria-label="Prototype shortcuts (prototype only)"
    >
      <div className="hc-proto-demo__card">
        <div
          className="hc-proto-demo__head"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          title="Drag to move"
        >
          <span className="hc-proto-demo__grip" aria-hidden>
            <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
              <circle cx="2" cy="2" r="1.5" />
              <circle cx="8" cy="2" r="1.5" />
              <circle cx="2" cy="8" r="1.5" />
              <circle cx="8" cy="8" r="1.5" />
              <circle cx="2" cy="14" r="1.5" />
              <circle cx="8" cy="14" r="1.5" />
            </svg>
          </span>
          {/* Review change: no account icon tile here (it sat between the grip and the title) */}
          <p className="hc-medium-semibold">Prototype shortcuts</p>
          <button
            type="button"
            className="hc-proto-demo__close"
            onClick={() => setOpen(false)}
            aria-label="Close prototype shortcuts"
            title="Close"
          >
            <Icon name="close-small" size={20} />
          </button>
        </div>
        {/* Review change: a divider under the header, like the ones between the sections */}
        <hr className="hc-proto-demo__divider" />
        {!signedOut && (
          <p className="hc-small hc-proto-demo__signed-in">
            Signed in as <span className="hc-small-semibold">{signedInAs}</span>
          </p>
        )}
        {/* Review change: test profiles. Pick one to open it (this tab starts over as that setup), or Create New Profile;
            with one open, Reset puts it back as it started and Copy Link gives a link that opens it */}
        <div className="hc-proto-demo__actions hc-proto-demo__profiles" role="group" aria-label="Profiles">
          <Select
            label="Profile"
            hideLabel
            className="hc-proto-demo__profile-select"
            placeholder="Open a profile…"
            value={profile && profiles.some((p) => p.id === profile.id) ? profile.id : ''}
            options={profiles.map((p) => ({ value: p.id, label: savedProfiles.includes(p) ? `${p.name} (saved)` : p.name }))}
            onValueChange={(id) => {
              const p = profiles.find((x) => x.id === id);
              if (p) openProfile(p);
            }}
          />
          {profile && describeProfile(profile) !== profile.name && <p className="hc-small hc-muted">{describeProfile(profile)}</p>}
          <Button {...PANEL_BUTTON} variant="secondary" onClick={() => setCreating(true)}>
            Create New Profile
          </Button>
          {profile && (
            <div className="hc-proto-demo__profile-row">
              <Button size="small" variant="secondary" onClick={() => openProfile(profile)} title="Start this profile over">
                Reset
              </Button>
              <Button size="small" variant="secondary" onClick={copyLink} title="Copy a link that opens this profile">
                {copied ? 'Copied' : 'Copy Link'}
              </Button>
              {savedCurrent && (
                <Button size="small" variant="secondary" onClick={() => deleteProfile(profile.id)} title="Take it off My profiles">
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>
        {creating && <ProfileDialog onCancel={() => setCreating(false)} />}
        <hr className="hc-proto-demo__divider" />
        {/* Review change: "Theme switch" text next to the sun / moon icon, like the other switches */}
        <Switch
          label={
            <span className="hc-proto-demo__fail-label">
              <ThemeIcon dark={theme === 'dark'} />
              <span className="hc-small">Theme switch</span>
            </span>
          }
          aria-label="Theme switch, dark mode"
          switchPosition="end"
          checked={theme === 'dark'}
          onCheckedChange={(on) => setTheme(on ? 'dark' : 'light')}
          className="hc-proto-demo__theme"
        />
        {/* Review change: desktop (web) or phone view, remembered in this browser; off = the desktop view */}
        <Switch
          label={
            <span className="hc-proto-demo__fail-label">
              <DeviceIcon phone={device === 'mobile'} />
              <span className="hc-small">Phone view</span>
            </span>
          }
          switchPosition="end"
          checked={device === 'mobile'}
          onCheckedChange={(on) => setDevice(on ? 'mobile' : 'web')}
          className="hc-proto-demo__fail"
        />
        {/* Review change: the short skeleton load when a page opens (pageLoading.tsx); off = pages show at once */}
        <Switch
          label={
            <span className="hc-proto-demo__fail-label">
              {/* Review change: the icon turns a full circle when switched (clockwise on, back when off) */}
              <span
                className={`hc-proto-demo__icon hc-proto-demo__loading-icon${pageLoading ? ' is-on' : ''}`}
                aria-hidden
              >
                <Icon name="in-process" size={20} />
              </span>
              <span className="hc-small">Page loading</span>
            </span>
          }
          switchPosition="end"
          checked={pageLoading}
          onCheckedChange={setPageLoading}
          className="hc-proto-demo__fail"
        />
        {/* Review change: pause the agent everywhere (kill switch, agentPaused.ts); signed-in pages only */}
        {!signedOut && getActiveUser() !== 'pro' && (
          <Switch
            label={
              <span className="hc-proto-demo__fail-label">
                <AgentIcon paused={agentPaused} />
                <span className="hc-small">Agent paused</span>
              </span>
            }
            switchPosition="end"
            checked={agentPaused}
            onCheckedChange={setAgentPaused}
            className="hc-proto-demo__fail"
          />
        )}
        {/* Review change: on screens that connect something (Calendar, Email, Devices), make connecting fail */}
        {failSwitch.visible && (
          <Switch
            label={
              <span className="hc-proto-demo__fail-label">
                <FailIcon on={failSwitch.on} />
                <span className="hc-small">Connections fail</span>
              </span>
            }
            switchPosition="end"
            checked={failSwitch.on}
            onCheckedChange={setConnectFail}
            className="hc-proto-demo__fail"
          />
        )}
        {/* Review change: the New users and Current users buttons moved to the Who uses HouseCue pop-up (each role's card,
            shells/WhoUsesDialog.tsx; opened by Get started). The panel keeps only what this page offers: a user's fill-in
            (sign in on C02 lists all eight; "<Role> Demo" on Your home, Agreements, the pro's setup steps…, run as the
            new user's on a sign-up when New was used last) and any other shortcut, e.g. Fill in 6-digit code. */}
        {(fillIns.length > 0 || otherShortcuts.length > 0) && <hr className="hc-proto-demo__divider" />}
        {fillIns.length > 0 && (
          <div className="hc-proto-demo__actions" role="group" aria-label="Fill in this page">
            <p className="hc-small hc-muted hc-proto-demo__group">Fill in this page</p>
            {fillIns.map(({ label, text, kind, i }) => (
              <Button
                key={label}
                {...PANEL_BUTTON}
                onClick={() => {
                  setDemoUserKind(kind);
                  actionsRef.current[i]?.onClick();
                }}
              >
                {text}
              </Button>
            ))}
          </div>
        )}
        {otherShortcuts.length > 0 && (
          <div className="hc-proto-demo__actions">
            {otherShortcuts.map(({ label, i }) => (
              <Button key={label} {...PANEL_BUTTON} onClick={() => actionsRef.current[i]?.onClick()}>
                {label}
              </Button>
            ))}
          </div>
        )}
        {/* Review change: Sign out is its own section, under a divider */}
        <hr className="hc-proto-demo__divider" />
        <div className="hc-proto-demo__actions">
          {/* Review change: sign out from anywhere, back to the landing page (C39), like Settings' Log out. Disabled
              whenever you're not signed in (see signedOut above). */}
          <Button
            {...PANEL_BUTTON}
            disabled={signedOut}
            title={signedOut ? 'You’re not signed in' : undefined}
            onClick={() => {
              setSignedInAs(null);
              navigate(screenPath('C39', 'homeowner'));
            }}
          >
            Sign out
          </Button>
        </div>
        {/* Review change: the new homeowner pages, one click each, while signed in as the homeowner; at the very
            bottom of the card, under Sign out */}
        {!signedOut && getActiveUser() === 'homeowner' && <NewPagesList current={code} />}
      </div>
    </aside>,
    document.body,
  );
}
