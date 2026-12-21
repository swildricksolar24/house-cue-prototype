import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../../../components/Icon/Icon';
import type { AccountHome } from '../../data/sample';
import { useCurrentHome } from '../../prototype/HomeContext';
import { getNickname } from '../../prototype/homeNickname';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { getHomeRole, getHomeTypes, usePropertiesChanged, type InactiveInfo } from '../../prototype/properties';
import { AddPropertyDialog } from './_add-property-dialog';
import './_property-switcher.css';
import { homeTab, type HomeTab } from './_home-links';

/**
 * Review change: the top of a property's side menu (_property-menu.tsx) is a pull-down like the account switcher (with
 * one property too, for Add Property). The property it shows and each one it lists use the same label
 * (PropertyLabel). It lists every property, active ones first, then Add Property (All Properties is the link above it). Picking one opens it on the same tab
 * (on the property's page), else on Details.
 */
const place = (h: AccountHome) => `${h.city}${h.zip ? ` ${h.zip}` : ''}`;
/** Review change: the whole address on one line (under a nickname) */
const fullAddress = (h: AccountHome) => `${h.address}, ${place(h)}`;

/**
 * Review change: how a property is named in its menu and the pull-down, the same everywhere: a status dot (green active,
 * grey inactive) and its name: the nickname, when there is one, with the whole address under it in the small grey text
 * (else the street address, with the city and zip under it); its Property Type and your role, each with an icon; then
 * an Inactive pill, when it is.
 */
function PropertyLabel({ home, fresh, off }: { home: AccountHome; fresh: boolean; off?: InactiveInfo }) {
  const nick = getNickname(fresh, home.id);
  const types = getHomeTypes(fresh, home.id);
  const status = off ? `Inactive since ${off.since}` : 'Active';
  return (
    <span className="hc-property-label">
      <span className="hc-property-label__top">
        <span className={`hc-property-label__dot${off ? ' hc-property-label__dot--off' : ''}`} title={status} />
        <span className="hc-visually-hidden">{status}: </span>
        <span className="hc-property-label__name">{nick || home.address}</span>
      </span>
      <span className="hc-property-label__rest">
        <span className="hc-property-label__place">{nick ? fullAddress(home) : place(home)}</span>
        <span className="hc-property-label__facts">
          {types.length > 0 && (
            <span className="hc-property-label__fact">
              <Icon name="house" size={16} label="Property type" />
              {types.join(', ')}
            </span>
          )}
          <span className="hc-property-label__fact">
            <Icon name="account" size={16} label="Your role" />
            {getHomeRole(fresh, home)}
          </span>
        </span>
        {off && <StatusPill label="Inactive" tone="neutral" />}
      </span>
    </span>
  );
}

export function PropertySwitcher() {
  const { home, homes, inactive, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const at = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (r) setPos({ left: r.left, top: r.bottom + 6, width: r.width });
    };
    at();
    window.addEventListener('resize', at);
    window.addEventListener('scroll', at, true);
    return () => {
      window.removeEventListener('resize', at);
      window.removeEventListener('scroll', at, true);
    };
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
  useEffect(() => {
    if (pos) menu.current?.querySelector<HTMLElement>('[aria-checked="true"], [role^="menuitem"]')?.focus({ preventScroll: true });
  }, [pos]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const onKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => items[(n + items.length) % items.length]?.focus();
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
  };
  // the property's page keeps its tab; any page deeper in (a room, an appliance) opens the other property's Details
  const tabNow = pathname === screenPath('C95', 'homeowner') ? (new URLSearchParams(search).get('tab') as HomeTab | null) : null;
  const pick = (h: AccountHome) => {
    setOpen(false);
    if (h.id === home.id) return;
    setHomeId(h.id);
    navigate(homeTab(tabNow ?? 'property'));
  };
  usePropertiesChanged();
  const row = (h: AccountHome) => {
    const current = h.id === home.id;
    return (
      <button
        key={h.id}
        type="button"
        role="menuitemradio"
        aria-checked={current}
        className={['hc-account-menu__item hc-property-menu__item', current && 'is-current'].filter(Boolean).join(' ')}
        onClick={() => pick(h)}
      >
        <PropertyLabel home={h} fresh={fresh} off={inactive[h.id]} />
        {current && (
          <span className="hc-account-menu__check" aria-label="Open now">
            <Icon name="check" size={20} />
          </span>
        )}
      </button>
    );
  };
  const live = homes.filter((h) => !inactive[h.id]);
  const off = homes.filter((h) => inactive[h.id]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={['hc-account-switcher hc-property-switcher', open && 'is-open'].filter(Boolean).join(' ')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${getNickname(fresh, home.id) || home.address}. Switch property`}
        onClick={() => setOpen((o) => !o)}
      >
        <PropertyLabel home={home} fresh={fresh} off={inactive[home.id]} />
        <span className="hc-account-switcher__caret" aria-hidden>
          ▾
        </span>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            className="hc-account-menu hc-account-menu--dropdown hc-property-menu"
            role="menu"
            aria-label="Switch property"
            style={pos ? { left: pos.left, top: pos.top, minWidth: Math.max(240, pos.width) } : { visibility: 'hidden' }}
            onKeyDown={onKey}
          >
            <div role="group" aria-label="Your Properties">
              <p className="hc-account-menu__label" aria-hidden>
                Your Properties
              </p>
              {[...live, ...off].map(row)}
            </div>
            <div className="hc-property-menu__foot">
              <button
                type="button"
                role="menuitem"
                className="hc-account-menu__item"
                onClick={() => {
                  setOpen(false);
                  setAdding(true);
                }}
              >
                <Icon name="plus" size={20} />
                <span className="hc-account-menu__name">Add Property</span>
              </button>
            </div>
          </div>,
          document.body,
        )}
      {adding && (
        <AddPropertyDialog
          onSaved={(h) => {
            setAdding(false);
            setHomeId(h.id);
            navigate(homeTab('property'));
          }}
          onCancel={() => setAdding(false)}
        />
      )}
    </>
  );
}
