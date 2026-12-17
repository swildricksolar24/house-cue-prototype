import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { Button } from '../../components/Button/Button';
import { accountHomes, homeowner, landlord, pro } from '../data/sample';
import { useAccounts } from '../prototype/accounts';
import { screenPath, stepPath } from '../prototype/journeys';
import {
  NEW_PEOPLE,
  addAccount,
  beginAddAccount,
  getAddedAccount,
  getRawNewUser,
  newHomeowner,
  useNewUser,
  type AccountOwner,
  type AddedAccountRole,
} from '../prototype/newUser';
import './AccountSwitcher.css';

/**
 * Review change (not in Figma): the account switcher. One person signs in once and can have more than one account: a
 * home account, a Pro business, a rental company. The switcher lists them (a count of what's new on the others), lets
 * you add the kind you don't have, and links to homes and rentals others shared with you (Choose an account).
 * - Web: at the top of the side menu (homeowner, landlord and pro), opening a menu under it
 * - Phone: a card at the top of the Account tab, opening a bottom sheet
 * Prototype: the demo people (Marty, Biff, Jordan) can add one account; a new user who just signed up has only theirs.
 */

type Kind = AccountOwner;
export type MyAccount = { id: string; kind: Kind; name: string; detail: string; initials: string; path: string; news: number };

const KIND_ICON: Record<Kind, IconName> = { homeowner: 'home', pro: 'service', landlord: 'dashboard' };
/** What's new on the demo accounts (prototype numbers); an account just added has nothing yet */
const DEMO_NEWS: Record<Kind, number> = { homeowner: 2, pro: 3, landlord: 1 };

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

const pathFor = (kind: Kind) =>
  kind === 'pro' ? `${screenPath('V08', 'pro')}?from=signin` : kind === 'landlord' ? screenPath('C79', 'landlord') : screenPath('C08', 'homeowner');

const ADD_OPTIONS: Record<AddedAccountRole, { label: string; detail: string }> = {
  homeowner: { label: 'Add your home', detail: 'Your own home’s records, upkeep and pros' },
  pro: { label: 'Add a Pro business', detail: 'Get jobs and payouts as a pro, apart from your home' },
};

/** The signed-in person's accounts, which one is open, what they can add; null where there's no switcher (tenant) */
export function useMyAccounts() {
  const { pathname } = useLocation();
  const { signedInAs, joined, invites } = useAccounts();
  useNewUser();
  const side = pathname.split('/')[1];
  const added = getAddedAccount();
  // A new user who signed up (not an account added to a demo person)
  const signedUpNew = added ? null : getRawNewUser();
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

  const account = (kind: Kind, isNew: boolean, business?: string): MyAccount => {
    const name =
      kind === 'homeowner' ? personName : kind === 'pro' ? (isNew ? business || 'Your Pro business' : pro.business) : landlord.company;
    const homes = isNew ? 1 : accountHomes.length;
    const detail =
      kind === 'homeowner' ? `Home · ${homes} ${homes === 1 ? 'property' : 'properties'}` : kind === 'pro' ? 'Pro business' : 'Rental company';
    return { id: kind, kind, name, detail, initials: initialsOf(name), path: pathFor(kind), news: isNew ? 0 : DEMO_NEWS[kind] };
  };

  const accounts: MyAccount[] = [account(signedInAs, fresh, fresh && signedInAs === 'pro' ? (NEW_PEOPLE.pro.business ?? '') : undefined)];
  if (added) accounts.push(account(added.role, true, added.business));
  const current = accounts.find((a) => a.kind === side) ?? null;
  // Add the kinds you don't have yet: demo people only, one added account at a time
  const canAdd = (['homeowner', 'pro'] as AddedAccountRole[]).filter(
    (k) => !fresh && !added && !accounts.some((a) => a.kind === k),
  );
  // Homes and rentals others shared with Marty (Choose an account)
  const shared = signedInAs === 'homeowner' && !fresh ? joined.length + invites.length : 0;
  const othersNew = accounts.filter((a) => a !== current).reduce((n, a) => n + a.news, 0);
  return { signedInAs, personName, email, accounts, current, canAdd, shared, othersNew, side };
}

/** The list inside the web menu and the phone sheet */
function AccountMenu({ onDone, onAdded }: { onDone: () => void; onAdded?: () => void }) {
  const navigate = useNavigate();
  const me = useMyAccounts();
  const open = (path: string) => {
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
  return (
    <>
      <div className="hc-account-menu__me">
        <span className="hc-small hc-muted">Signed in as</span>
        <span className="hc-medium-semibold">{me.personName}</span>
        <span className="hc-small hc-muted">{me.email}</span>
      </div>
      <p className="hc-account-menu__label" aria-hidden>
        Your accounts
      </p>
      {me.accounts.map((a) => {
        const current = a === me.current;
        return (
          <button
            key={a.id}
            type="button"
            role="menuitemradio"
            aria-checked={current}
            className={['hc-account-menu__item', current && 'is-current'].filter(Boolean).join(' ')}
            onClick={() => (current ? onDone() : open(a.path))}
          >
            <span className={`hc-account-avatar hc-account-avatar--${a.kind}`} aria-hidden>
              {a.initials || <Icon name={KIND_ICON[a.kind]} size={16} />}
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
      })}
      {me.shared > 0 && (
        <button type="button" role="menuitem" className="hc-account-menu__item" onClick={() => open('/accounts')}>
          <span className="hc-account-avatar hc-account-avatar--shared" aria-hidden>
            <Icon name="users" size={16} />
          </span>
          <span className="hc-account-menu__text">
            <span className="hc-account-menu__name">Shared with you</span>
            <span className="hc-account-menu__detail">Homes and rentals others invited you to</span>
          </span>
          <Icon name="arrow-back" size={16} className="hc-account-menu__go" />
        </button>
      )}
      {me.canAdd.length > 0 && (
        <>
          <div className="hc-account-menu__divider" role="separator" />
          {me.canAdd.map((k) => (
            <button key={k} type="button" role="menuitem" className="hc-account-menu__item" onClick={() => add(k)}>
              <span className="hc-account-avatar hc-account-avatar--add" aria-hidden>
                <Icon name="plus" size={16} />
              </span>
              <span className="hc-account-menu__text">
                <span className="hc-account-menu__name">{ADD_OPTIONS[k].label}</span>
                <span className="hc-account-menu__detail">{ADD_OPTIONS[k].detail}</span>
              </span>
            </button>
          ))}
        </>
      )}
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
