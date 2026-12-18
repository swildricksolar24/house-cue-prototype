import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { Button } from '../../components/Button/Button';
import { homeowner, landlord, pro, sampleInvites } from '../data/sample';
import { setSignedInAs, useAccounts } from '../prototype/accounts';
import { useCurrentHome } from '../prototype/HomeContext';
import { screenPath, stepPath } from '../prototype/journeys';
import { useManagedPlacement } from '../prototype/managedPlacement';
import { usePrototype } from '../prototype/PrototypeContext';
import { setExplainerMode, useExplainerMode } from '../prototype/explainer';
import {
  NEW_PEOPLE,
  addAccount,
  beginAddAccount,
  getAddedAccount,
  getAddedAccounts,
  getRawNewUser,
  newHomeowner,
  openAccount,
  useNewUser,
  type AccountOwner,
  type AddedAccount,
  type AddedAccountRole,
} from '../prototype/newUser';
import { getHomeRole } from '../prototype/properties';
import { titleCase } from '../format';
import { playTenantAs } from '../prototype/tenantInvite';
import { withCompany } from '../prototype/portfolio';
import './AccountSwitcher.css';

/**
 * Review change (not in Figma): the account switcher. One person signs in once and can have more than one account.
 * Review change: the list is in three sections, so you click the exact account you want:
 * - Your Home (was Owned): your home account (your own properties); Your Business for a landlord's own company
 * - Shared: each property someone shared with you (as a co-owner, caregiver, property manager or tenant), and invites
 *   waiting
 * - Pro: each of your Pro businesses (you can have several, e.g. an electric company and a property management
 *   company); under one, the properties it manages, when you accepted a property manager invite for it
 * Then Add Your Home (if you have none) and Add Pro Account (always), outlined buttons, and See All Accounts, a text button, stacked; See All Accounts is the same list on its own
 * page (Choose an account, /accounts). Review change: then two shortcuts, Account settings (the open account's Account
 * page: C34, or V24 for a Pro business) and Sign out. Review change: Dark Mode or Light Mode first (whichever isn't on);
 * the three in title case (Account Settings, Sign Out).
 * - Web: at the top of the side menu (homeowner, landlord and pro), opening a menu under it
 * - Phone: a card at the top of the Account tab, opening a bottom sheet
 * Prototype: the demo people (Marty, Biff, Jordan) can add accounts; a new user who just signed up has only theirs.
 */

type Kind = AccountOwner | 'shared';
type Section = 'owned' | 'shared' | 'pro';
export type MyAccount = {
  id: string;
  kind: Kind;
  section: Section;
  name: string;
  detail: string;
  initials: string;
  news: number;
  /** Opens it: switches the open account if needed, then goes there */
  open: () => string;
  /** The added account it is (none for the person's own) */
  added?: AddedAccount;
  /** Listed under the account before it (a property a Pro business manages) */
  sub?: boolean;
  icon?: IconName;
};

const KIND_ICON: Record<Kind, IconName> = { homeowner: 'home', pro: 'service', landlord: 'dashboard', shared: 'users' };
/** What's new on the demo accounts (prototype numbers); an account just added has nothing yet */
const DEMO_NEWS: Record<AccountOwner, number> = { homeowner: 2, pro: 3, landlord: 1 };
const SECTION_LABEL: Record<Section, string> = { owned: 'Your Home', shared: 'Shared with you', pro: 'Pro' };

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

const pathFor = (kind: AccountOwner) =>
  kind === 'pro' ? `${screenPath('V08', 'pro')}?from=signin` : kind === 'landlord' ? screenPath('C79', 'landlord') : screenPath('C08', 'homeowner');

const ADD_OPTIONS: Record<AddedAccountRole, { label: string; detail: string }> = {
  homeowner: { label: 'Add Your Home', detail: 'Your own home’s records, upkeep and pros' },
  pro: { label: 'Add Pro Account', detail: 'Get jobs and payouts as a pro, apart from your home. You can have more than one.' },
};

/** The signed-in person's accounts, which one is open, what they can add */
export function useMyAccounts() {
  const { pathname } = useLocation();
  const { signedInAs, joined, invites } = useAccounts();
  const { homes, setHomeId } = useCurrentHome();
  const placement = useManagedPlacement();
  useNewUser();
  const side = pathname.split('/')[1];
  const active = getAddedAccount();
  const addedList = getAddedAccounts();
  // A new user who signed up (not an account added to a demo person)
  const signedUpNew = addedList.length || active ? null : getRawNewUser();
  const fresh = signedUpNew === signedInAs;

  const personName = (() => {
    if (signedInAs === 'homeowner') {
      const p = fresh ? newHomeowner() : homeowner;
      return `${p.firstName} ${p.lastName}`.trim();
    }
    const p = fresh ? NEW_PEOPLE[signedInAs] : signedInAs === 'pro' ? pro : landlord;
    return `${p.firstName} ${p.lastName}`;
  })();
  const email = signedInAs === 'homeowner' ? (fresh ? newHomeowner().email : homeowner.email) : fresh ? NEW_PEOPLE[signedInAs].email : signedInAs === 'pro' ? pro.email : landlord.email;

  // Review change: under each account's name, only what you are there (Homeowner, Pro, Landlord, Caregiver, Tenant,
  // Property Manager…); no property counts or cities. Review change: a Pro business reads Pro and your title there
  // (AddedAccount title: Owner, Project Manager…; Owner when not set)
  const account = (kind: AccountOwner, isNew: boolean, added?: AddedAccount, business?: string): MyAccount => {
    const name = kind === 'homeowner' ? personName : kind === 'pro' ? (isNew ? business || 'Your Pro business' : pro.business) : landlord.company;
    const detail = kind === 'homeowner' ? 'Homeowner' : kind === 'pro' ? `Pro · ${added?.title ?? 'Owner'}` : 'Landlord';
    return {
      id: added?.id ?? kind,
      kind,
      section: kind === 'pro' ? 'pro' : 'owned',
      name,
      detail,
      initials: initialsOf(name),
      news: isNew ? 0 : DEMO_NEWS[kind],
      added,
      open: () => {
        openAccount(added ?? null);
        return pathFor(kind);
      },
    };
  };

  const own = account(signedInAs, fresh, undefined, fresh && signedInAs === 'pro' ? (NEW_PEOPLE.pro.business ?? '') : undefined);
  const addedAccounts = addedList.map((a) => account(a.role, true, a, a.business));
  const mine = [own, ...addedAccounts];

  // Shared with you: properties on your home account with another role, and accounts joined by invite
  const shared: MyAccount[] = [];
  if (signedInAs === 'homeowner' && !fresh) {
    homes
      .filter((h) => getHomeRole(false, h) !== 'Owner')
      .forEach((h) => {
        const role = getHomeRole(false, h);
        shared.push({
          id: `shared-${h.id}`,
          kind: 'shared',
          section: 'shared',
          name: h.address,
          detail: titleCase(role),
          initials: '',
          news: 0,
          icon: 'home',
          open: () => {
            openAccount(null);
            setHomeId(h.id);
            return `${screenPath('C95', 'homeowner')}?tab=property`;
          },
        });
      });
    joined
      .filter((a) => a.role !== 'homeowner' && !(a.role === 'landlord' && placement && placement !== 'personal'))
      .forEach((a) =>
        shared.push({
          id: `joined-${a.id}`,
          kind: 'shared',
          section: 'shared',
          name: a.role === 'landlord' ? withCompany(a.title) : sampleInvites.tenant.properties[0].address,
          detail: a.role === 'landlord' ? 'Property Manager' : 'Tenant',
          initials: '',
          news: 0,
          icon: a.role === 'landlord' ? 'dashboard' : 'home',
          open: () => {
            openAccount(null);
            if (a.role === 'tenant') {
              playTenantAs({ propertyId: 'roosevelt', tenantId: 'marty', name: `${homeowner.firstName} ${homeowner.lastName}`, email: homeowner.email, unit: 'A', short: '1418 E Roosevelt St', city: 'Phoenix' });
              return screenPath('C84', 'tenant');
            }
            return screenPath('C79', 'landlord');
          },
        }),
      );
  }
  const waiting = signedInAs === 'homeowner' && !fresh ? invites.length : 0;

  // Pro: each business, and under the one you chose, the rentals you manage for Biff
  const managed = joined.find((a) => a.role === 'landlord');
  const pros: MyAccount[] = mine
    .filter((a) => a.kind === 'pro')
    .flatMap((a) =>
      managed && placement && placement === (a.added?.id ?? 'pro')
        ? [
            a,
            {
              id: `managed-${a.id}`,
              kind: 'shared' as const,
              section: 'pro' as const,
              name: withCompany(managed.title),
              detail: 'Property Manager',
              initials: '',
              news: 0,
              sub: true,
              icon: 'dashboard' as const,
              open: () => {
                openAccount(a.added ?? null);
                return screenPath('C79', 'landlord');
              },
            },
          ]
        : [a],
    );

  const accounts: MyAccount[] = [...mine.filter((a) => a.kind !== 'pro'), ...shared, ...pros];
  // The open one: on this side of the app, the added account that's open, else your own
  const current =
    mine.find((a) => a.kind === side && (active ? a.added?.id === active.id || (!a.added && active.role !== side) : !a.added)) ??
    mine.find((a) => a.kind === side) ??
    null;
  // Add your home if you have none; a Pro business always (demo people only: a new user has just theirs)
  const canAdd = (['homeowner', 'pro'] as AddedAccountRole[]).filter((k) => !fresh && (k === 'pro' || !mine.some((a) => a.kind === k)));
  const othersNew = mine.filter((a) => a !== current).reduce((n, a) => n + a.news, 0);
  return { signedInAs, personName, email, accounts, mine, current, canAdd, waiting, othersNew, side };
}

/** Review change: the Account settings page for the open account: C34, or V24 for a Pro business */
export function useAccountSettingsPath() {
  const { side } = useMyAccounts();
  return side === 'pro' ? screenPath('V24', 'pro') : screenPath('C34', side === 'landlord' ? 'landlord' : 'homeowner');
}

/** The list inside the web menu and the phone sheet */
function AccountMenu({ onDone, onAdded }: { onDone: () => void; onAdded?: () => void }) {
  const navigate = useNavigate();
  const me = useMyAccounts();
  const { theme, setTheme } = usePrototype();
  const explaining = useExplainerMode();
  const go = (path: string) => {
    onDone();
    navigate(path);
  };
  const add = (role: AddedAccountRole) => {
    onAdded?.();
    onDone();
    if (role === 'homeowner') {
      // Your home (C04) next, as in the homeowner sign-up: you're already signed in
      addAccount(me.signedInAs, 'homeowner');
      return navigate(screenPath('C04', 'homeowner'));
    }
    // The pro sign-up (V01) asks only for the business; it's added on Continue
    beginAddAccount(me.signedInAs, 'pro');
    navigate(stepPath('pro-sign-up', 2, 'pro'));
  };
  const item = (a: MyAccount) => {
    const current = a === me.current;
    return (
      <button
        key={a.id}
        type="button"
        role="menuitemradio"
        aria-checked={current}
        className={['hc-account-menu__item', current && 'is-current', a.sub && 'hc-account-menu__item--sub'].filter(Boolean).join(' ')}
        onClick={() => (current ? onDone() : go(a.open()))}
      >
        <span className={`hc-account-avatar hc-account-avatar--${a.kind}`} aria-hidden>
          {a.initials || <Icon name={a.icon ?? KIND_ICON[a.kind]} size={16} />}
        </span>
        <span className="hc-account-menu__text">
          <span className="hc-account-menu__name">{a.name}</span>
          <span className="hc-account-menu__detail">{a.detail}</span>
        </span>
        {current ? (
          <span className="hc-account-menu__check" aria-label="Open now">
            <Icon name="check" size={20} />
          </span>
        ) : (
          a.news > 0 && <span className="hc-account-menu__news">{a.news} new</span>
        )}
      </button>
    );
  };
  // Review change: Your Home for a homeowner's own (was Owned); a landlord's own company is Your Business
  const sectionLabel = (s: Section) => (s === 'owned' && me.accounts.some((a) => a.section === 'owned' && a.kind === 'landlord') ? 'Your Business' : SECTION_LABEL[s]);
  const sections = (['owned', 'shared', 'pro'] as Section[]).filter((s) => me.accounts.some((a) => a.section === s) || (s === 'shared' && me.waiting > 0));
  return (
    <>
      {/* Review change (tidier): one line; the name is the first account under it */}
      <p className="hc-small hc-muted hc-account-menu__me">
        Signed in as <span className="hc-small-semibold hc-account-menu__email">{me.email}</span>
      </p>
      {sections.map((s) => (
        <div key={s} role="group" aria-label={sectionLabel(s)}>
          <p className="hc-account-menu__label" aria-hidden>
            {sectionLabel(s)}
          </p>
          {me.accounts.filter((a) => a.section === s).map(item)}
          {s === 'shared' && me.waiting > 0 && (
            <button type="button" role="menuitem" className="hc-account-menu__item" onClick={() => go('/accounts')}>
              <span className="hc-account-avatar hc-account-avatar--shared" aria-hidden>
                <Icon name="email" size={16} />
              </span>
              <span className="hc-account-menu__text">
                <span className="hc-account-menu__name">
                  {me.waiting} {me.waiting === 1 ? 'invite' : 'invites'} waiting
                </span>
                <span className="hc-account-menu__detail">Accept or decline them</span>
              </span>
            </button>
          )}
        </div>
      ))}
      {/* Review change (tidier): Add Pro Account (and Add Your Home, when you have none), an outlined button with a plus,
          and See All Accounts, a plain text button, stacked full width (were rows with a line of explanation each) */}
      {(me.canAdd.length > 0 || me.signedInAs !== 'landlord') && (
        <div className="hc-account-menu__buttons">
          {me.canAdd.map((k) => (
            <Button key={k} variant="secondary" size="small" leadingIcon="plus" fullWidth role="menuitem" title={ADD_OPTIONS[k].detail} onClick={() => add(k)}>
              {ADD_OPTIONS[k].label}
            </Button>
          ))}
          {me.signedInAs !== 'landlord' && (
            <Button variant="tertiary" size="small" leadingIcon="users" fullWidth role="menuitem" title="Every account and property, on one page" onClick={() => go('/accounts')}>
              See All Accounts
            </Button>
          )}
        </div>
      )}
      <div className="hc-account-menu__divider" role="separator" />
      {/* Review change: Explainer Mode (prototype/explainer.ts), the only place to turn the snippets on and off; a switch at
          the end shows whether it's on, and the menu stays open */}
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={explaining}
        className="hc-account-menu__item hc-account-menu__item--plain"
        onClick={() => setExplainerMode(!explaining)}
      >
        <Icon name="visibility" size={20} />
        <span className="hc-account-menu__name">Explainer Mode</span>
        <span className={['hc-account-menu__switch', explaining && 'is-on'].filter(Boolean).join(' ')} aria-hidden>
          <span />
        </span>
      </button>
      {/* Review change: Dark Mode with a switch, like Explainer Mode (was a Dark Mode / Light Mode row); the menu stays open */}
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={theme === 'dark'}
        className="hc-account-menu__item hc-account-menu__item--plain"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        <Icon name="dark-mode" size={20} />
        <span className="hc-account-menu__name">Dark Mode</span>
        <span className={['hc-account-menu__switch', theme === 'dark' && 'is-on'].filter(Boolean).join(' ')} aria-hidden>
          <span />
        </span>
      </button>
      <button
        type="button"
        role="menuitem"
        className="hc-account-menu__item hc-account-menu__item--plain"
        onClick={() => go(me.side === 'pro' ? screenPath('V24', 'pro') : screenPath('C34', me.side === 'landlord' ? 'landlord' : 'homeowner'))}
      >
        <Icon name="settings" size={20} />
        <span className="hc-account-menu__name">Account Settings</span>
      </button>
      <button
        type="button"
        role="menuitem"
        className="hc-account-menu__item hc-account-menu__item--plain"
        onClick={() => {
          setSignedInAs(null);
          go(screenPath('C39', 'homeowner'));
        }}
      >
        <Icon name="logout" size={20} />
        <span className="hc-account-menu__name">Sign Out</span>
      </button>
    </>
  );
}

/** Arrow keys move through the menu's items; Escape closes it */
function menuKeys(menu: HTMLElement | null, close: () => void) {
  return (e: ReactKeyboardEvent<HTMLElement>) => {
    const items = [...(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => items[(n + items.length) % items.length]?.focus();
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
  };
}

/** Web: the account at the top of the side menu; folded to its icons, just the avatar */
export function AccountSwitcher({ collapsed = false }: { collapsed?: boolean }) {
  const me = useMyAccounts();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const place = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (r) setPos(collapsed ? { left: r.right + 8, top: r.top } : { left: r.left, top: r.bottom + 6 });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, collapsed]);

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

  useEffect(() => {
    if (pos) menu.current?.querySelector<HTMLElement>('[aria-checked="true"], [role^="menuitem"]')?.focus({ preventScroll: true });
  }, [pos]);

  const shown = me.current ?? me.accounts[0];
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={['hc-account-switcher', collapsed && 'hc-account-switcher--collapsed', open && 'is-open'].filter(Boolean).join(' ')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${shown.name}, ${shown.detail}. Switch account`}
        title={collapsed ? `${shown.name} · Switch account` : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={`hc-account-avatar hc-account-avatar--${shown.kind}`} aria-hidden>
          {shown.initials || <Icon name={KIND_ICON[shown.kind]} size={16} />}
          {me.othersNew > 0 && <span className="hc-account-avatar__dot" />}
        </span>
        {!collapsed && (
          <>
            <span className="hc-account-switcher__text" aria-hidden>
              <span className="hc-account-switcher__name">{shown.name}</span>
              <span className="hc-account-switcher__detail">
                {shown.detail}
                {me.othersNew > 0 && ` · ${me.othersNew} new elsewhere`}
              </span>
            </span>
            <span className="hc-account-switcher__caret" aria-hidden>
              ▾
            </span>
          </>
        )}
      </button>
      {/* On the page's top layer: inside the side menu's column, the page content was drawn over its right edge */}
      {open &&
        createPortal(
        <div
          ref={menu}
          className="hc-account-menu hc-account-menu--dropdown"
          role="menu"
          aria-label="Switch account"
          style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
          onKeyDown={menuKeys(menu.current, close)}
        >
          <AccountMenu onDone={() => setOpen(false)} />
        </div>,
          document.body,
        )}
    </>
  );
}

/** Phone: a card at the top of the Account tab, Switch opens the accounts in a bottom sheet */
export function AccountSwitcherCard() {
  const me = useMyAccounts();
  const [open, setOpen] = useState(false);
  const shown = me.current ?? me.accounts[0];
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) sheet.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus({ preventScroll: true });
  }, [open]);
  return (
    <section className="hc-account-card" aria-label="Account">
      <span className={`hc-account-avatar hc-account-avatar--large hc-account-avatar--${shown.kind}`} aria-hidden>
        {shown.initials || <Icon name={KIND_ICON[shown.kind]} size={20} />}
        {me.othersNew > 0 && <span className="hc-account-avatar__dot" />}
      </span>
      <span className="hc-account-card__text">
        <span className="hc-medium-semibold">{shown.name}</span>
        <span className="hc-small hc-muted">
          {shown.detail}
          {me.othersNew > 0 && ` · ${me.othersNew} new elsewhere`}
        </span>
      </span>
      <Button variant="secondary" size="small" onClick={() => setOpen(true)} aria-haspopup="menu">
        Switch
      </Button>
      {open && (
        <div className="hc-account-sheet">
          <div className="hc-account-sheet__scrim" onClick={() => setOpen(false)} aria-hidden />
          <div
            ref={sheet}
            className="hc-account-sheet__panel hc-account-menu"
            role="menu"
            aria-label="Switch account"
            onKeyDown={menuKeys(sheet.current, () => setOpen(false))}
          >
            <span className="hc-account-sheet__grabber" aria-hidden />
            <AccountMenu onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </section>
  );
}
