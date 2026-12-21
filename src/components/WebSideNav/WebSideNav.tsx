import { createContext, useContext, useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../Icon/Icon';
import { Logo } from '../Logo/Logo';
import { roleNavItems, withPaths, type AppRole, type NavItem, type RoleNavKey } from '../TabBar/TabBar';
import './WebSideNav.css';

/* ------------------------------------------------------------------ */
/* Shared 248px web menu shell (also used by VendorWebSideNav and      */
/* ConsoleSideNav): logo, switcher card, items, spacer, footer item.   */
/* ------------------------------------------------------------------ */

export type SideNavFooterItemProps = {
  label: string;
  icon: IconName;
  /** Emergency = danger outline + danger text/icon; Default = plain row with semibold label */
  tone?: 'default' | 'emergency';
  /** Icon colour for the default tone (Sign out uses danger) */
  iconTone?: 'text' | 'danger';
  to?: string;
  onClick?: () => void;
  /** Greyed out and not clickable; `disabledTitle` is its tooltip */
  disabled?: boolean;
  disabledTitle?: string;
  /** The current page (e.g. Help while you're on it): highlighted like an active item */
  active?: boolean;
};

/** Pinned bottom row (Emergency / Help / Sign out). */
export function SideNavFooterItem({
  label,
  icon,
  tone = 'default',
  iconTone = 'text',
  to,
  onClick,
  disabled = false,
  disabledTitle = 'Not available yet',
  active = false,
}: SideNavFooterItemProps) {
  const collapsed = useContext(CollapsedContext);
  const className = [
    'hc-side-nav__item',
    'hc-side-nav__footer-item',
    `hc-side-nav__footer-item--${tone}`,
    iconTone === 'danger' && 'hc-side-nav__footer-item--danger-icon',
    disabled && 'hc-side-nav__item--disabled',
    active && 'hc-side-nav__item--active',
  ]
    .filter(Boolean)
    .join(' ');
  const current = active ? ('page' as const) : undefined;
  const content = (
    <>
      <Icon name={icon} size={24} />
      <span className="hc-side-nav__label">{label}</span>
    </>
  );
  if (disabled)
    return (
      <span className={className} aria-disabled="true" title={collapsed ? undefined : disabledTitle} data-tip-note={disabledTitle}>
        {content}
      </span>
    );
  return to ? (
    <Link to={to} className={className} onClick={onClick} aria-current={current}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onClick} aria-current={current}>
      {content}
    </button>
  );
}

/** Review change: the menu is folded to icons (SideNavShell `collapsed`); items then leave their tooltips to the menu */
const CollapsedContext = createContext(false);
/** Review change: whether the side menu is folded to icons, for rows passed in (e.g. the menu's search) */
export const useSideNavCollapsed = () => useContext(CollapsedContext);

type Tip = { text: string; note?: string; x: number; y: number };

export type SideNavShellProps<K extends string> = {
  items: NavItem<K>[];
  active?: K;
  paths?: Partial<Record<K, string>>;
  /** Items shown greyed out and not clickable (e.g. a destination that isn't built yet) */
  disabled?: K[];
  /** Tooltip on disabled items. Default "Not available yet" */
  disabledTitle?: string;
  /** Small muted line in the switcher card (e.g. "Home", "Business") */
  switcherLabel: string;
  /** Main switcher line; a ▾ is appended */
  switcherValue: string;
  onSwitcherClick?: () => void;
  /** The switcher's menu is open (sets aria-expanded and flips the ▾) */
  switcherExpanded?: boolean;
  /** Review change: leave out the switcher card (e.g. the prototype's web app nav) */
  hideSwitcher?: boolean;
  /** Review change: a small muted note after an item's label, after a dash, by item key (e.g. "Account – Landlord") */
  itemNotes?: Partial<Record<K, string>>;
  /** Review change: a count at the end of an item, by item key, with what it counts for screen readers (e.g. Projects 2,
   *  "2 quotes to review"); a dot on the icon when the menu is folded */
  itemCounts?: Partial<Record<K, { count: number; label: string }>>;
  /** Route of the logo link. Default "/" */
  logoTo?: string;
  /** Row(s) above the first item */
  lead?: ReactNode;
  /** Review change: a row above the logo (the app's Dashboard, Agent, Messages, Calendar and Search icons); give its
   *  buttons the class `hc-side-nav__toggle` and a `data-tip` */
  head?: ReactNode;
  /** Review change: the account switcher: under the logo; folded to icons, first, above `head`, and no logo */
  account?: ReactNode;
  /** Review change: row(s) right after the last item, before the spacer (e.g. Emergency under Account) */
  trail?: ReactNode;
  footer?: ReactNode;
  /**
   * Review change: fold the menu to its icons (80px). Hovering or focusing an icon then shows its name in a tooltip.
   * Give `onToggleCollapsed` to show the panel button (collapse / expand) in its own row at the bottom of the menu.
   */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Review change: icon buttons in the panel button's row, before it (e.g. Dark Mode and Settings); give them the class
   *  `hc-side-nav__toggle` and a `data-tip` for the tooltip */
  tools?: ReactNode;
  /** Review change: with `collapsed`, the menu slides open over the page while the pointer is on it (or focus is in it) */
  hoverExpand?: boolean;
  /** Review change: the shortcut named in the panel button's tooltip (e.g. "[") */
  toggleShortcut?: string;
  className?: string;
  'aria-label'?: string;
};

export function SideNavShell<K extends string>({
  items,
  active,
  paths,
  disabled,
  disabledTitle = 'Not available yet',
  switcherLabel,
  switcherValue,
  onSwitcherClick,
  switcherExpanded,
  hideSwitcher = false,
  itemNotes,
  itemCounts,
  logoTo = '/',
  lead,
  head,
  account,
  trail,
  footer,
  collapsed: collapsedProp = false,
  onToggleCollapsed,
  tools,
  hoverExpand = false,
  toggleShortcut,
  className,
  'aria-label': ariaLabel = 'Main',
}: SideNavShellProps<K>) {
  // Review change: Expand on hover (Settings → Side menu): folded until the pointer rests on the menu (a short wait, so
  // passing over it on the way somewhere doesn't open it) or keyboard focus moves into it; then it opens over the page
  const [peek, setPeek] = useState(false);
  const peekTimer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(peekTimer.current), []);
  const peeking = hoverExpand && collapsedProp && peek;
  const collapsed = collapsedProp && !peeking;
  const peekEvents = hoverExpand && collapsedProp
    ? {
        onMouseEnter: () => {
          window.clearTimeout(peekTimer.current);
          peekTimer.current = window.setTimeout(() => setPeek(true), 150);
        },
        onMouseLeave: () => {
          window.clearTimeout(peekTimer.current);
          setPeek(false);
        },
        onFocusCapture: () => setPeek(true),
        onBlurCapture: (e: FocusEvent<HTMLElement>) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPeek(false);
        },
      }
    : {};
  // Review change: the name of the icon under the pointer (or keyboard focus): every item while the menu is folded, and
  // the panel button always
  const [tip, setTip] = useState<Tip | null>(null);
  const showTip = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.hc-side-nav__item, .hc-side-nav__logo, .hc-side-nav__toggle');
    if (!el) return setTip(null);
    const always = el.dataset.tip != null;
    if (!collapsed && !always) return setTip(null);
    const text = el.dataset.tip ?? el.querySelector('.hc-side-nav__label')?.textContent ?? el.getAttribute('aria-label') ?? '';
    if (!text) return setTip(null);
    const r = el.getBoundingClientRect();
    setTip({ text, note: el.dataset.tipNote, x: r.right + 8, y: r.top + r.height / 2 });
  };
  const hideTip = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const next = e.relatedTarget as Node | null;
    const from = (e.target as HTMLElement).closest('.hc-side-nav__item, .hc-side-nav__logo, .hc-side-nav__toggle');
    if (from && next && from.contains(next)) return;
    setTip(null);
  };
  const tipEvents = { onMouseOver: showTip, onMouseOut: hideTip, onFocus: showTip, onBlur: hideTip, onClick: () => setTip(null) };
  // Review change: with the panel button, the menu sits in a wrapper that takes the className and keeps the menu's
  // column width (80px folded), so with Expand on hover the open menu lies over the page instead of pushing it
  const toggleTip = hoverExpand && collapsedProp ? 'Keep menu open' : collapsedProp ? 'Expand menu' : 'Collapse menu';
  const nav = (
    <nav
      className={['hc-side-nav', collapsed && 'hc-side-nav--collapsed', !onToggleCollapsed && className].filter(Boolean).join(' ')}
      aria-label={ariaLabel}
      {...(onToggleCollapsed ? {} : tipEvents)}
      onScroll={() => setTip(null)}
    >
      {/* Review change: folded, the account comes first, then the top row, and the logo is left out (with a top row) */}
      {collapsed && account}
      {head}
      {(!collapsed || !head) && (
        <Link to={logoTo} className="hc-side-nav__logo" aria-label="HouseCue home">
          {/* Review change: the logo stretches across the column (216px inside the padding); folded, just the symbol */}
          {collapsed ? <Logo type="symbol" height={40} /> : <Logo fill />}
        </Link>
      )}
      {!collapsed && account}
      {!hideSwitcher && !collapsed && (
        <button
          type="button"
          className={['hc-side-nav__switcher', switcherExpanded && 'is-open'].filter(Boolean).join(' ')}
          onClick={onSwitcherClick}
          aria-haspopup="menu"
          aria-expanded={switcherExpanded ?? false}
        >
          <span className="hc-side-nav__switcher-label">{switcherLabel}</span>
          <span className="hc-side-nav__switcher-value">
            {switcherValue}{' '}
            <span className="hc-side-nav__switcher-caret" aria-hidden>
              ▾
            </span>
          </span>
        </button>
      )}
      {lead}
      <ul className="hc-side-nav__items">
        {withPaths(items, paths).map((item) => {
          const isActive = item.key === active;
          const content = (
            <>
              <Icon name={item.icon} size={24} />
              {itemNotes?.[item.key] ? (
                <span className="hc-side-nav__text">
                  <span className="hc-side-nav__label">{item.label}</span>
                  <span className="hc-side-nav__note">– {itemNotes[item.key]}</span>
                </span>
              ) : (
                <span className="hc-side-nav__label">{item.label}</span>
              )}
              {itemCounts?.[item.key] && itemCounts[item.key]!.count > 0 && (
                <span className="hc-side-nav__count">
                  <span aria-hidden>{itemCounts[item.key]!.count}</span>
                  <span className="hc-visually-hidden">, {itemCounts[item.key]!.label}</span>
                </span>
              )}
            </>
          );
          return (
            <li key={item.key}>
              {/* Review change: a small all-caps section label above the item (e.g. MENU); not when folded to icons */}
              {item.section && !collapsed && <span className="hc-side-nav__section">{item.section}</span>}
              {disabled?.includes(item.key) ? (
                <span
                  className="hc-side-nav__item hc-side-nav__item--disabled"
                  aria-disabled="true"
                  title={collapsed ? undefined : disabledTitle}
                  data-tip-note={disabledTitle}
                >
                  {content}
                </span>
              ) : (
                <Link
                  to={item.to}
                  className={['hc-side-nav__item', isActive && 'hc-side-nav__item--active'].filter(Boolean).join(' ')}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {content}
                </Link>
              )}
              {/* Review change: a separator line after the item (e.g. after Find a Pro) */}
              {item.dividerAfter && <hr className="hc-side-nav__divider" />}
            </li>
          );
        })}
      </ul>
      {trail}
      <div className="hc-side-nav__spacer" />
      {footer}
      {/* Review change: the panel button, in its own row at the bottom (stays in view when the menu scrolls); icon only,
          its name and shortcut in the tooltip */}
      {onToggleCollapsed && (
        <div className="hc-side-nav__toggle-row">
          {tools}
          <button
            type="button"
            className="hc-side-nav__toggle"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsedProp}
            aria-label={toggleTip}
            aria-keyshortcuts={toggleShortcut}
            data-tip={toggleTip}
            data-tip-note={toggleShortcut ? `Shortcut: ${toggleShortcut}` : undefined}
          >
            <Icon name={collapsedProp ? 'panel-expand' : 'panel-collapse'} size={20} />
          </button>
        </div>
      )}
    </nav>
  );
  return (
    <CollapsedContext.Provider value={collapsed}>
    {onToggleCollapsed ? (
      <div
        className={['hc-side-nav-wrap', collapsedProp && 'hc-side-nav-wrap--folded', peeking && 'hc-side-nav-wrap--peek', className].filter(Boolean).join(' ')}
        {...tipEvents}
        {...peekEvents}
      >
        {nav}
      </div>
    ) : (
      nav
    )}
    {tip &&
      createPortal(
        <span className="hc-side-nav__tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
          {tip.note && <span className="hc-side-nav__tip-note">{tip.note}</span>}
        </span>,
        document.body,
      )}
    </CollapsedContext.Provider>
  );
}

/* ------------------------------------------------------------------ */

const defaultSwitcher: Record<AppRole, { label: string; value: string }> = {
  homeowner: { label: 'Home', value: '2218 W Palm Ln, Phoenix' },
  landlord: { label: 'Portfolio', value: 'Mesa Verde Holdings · 5 properties' },
  tenant: { label: 'Tenant · Unit A', value: '1418 E Roosevelt St, Phoenix' },
};

export type WebSideNavProps<R extends AppRole = AppRole> = {
  /** Homeowner (5 items), Landlord (Portfolio first, no Agent — pair with AgentFab Extended), Tenant (4 items) */
  role?: R;
  /** Key of the highlighted item */
  active?: RoleNavKey[R];
  /** Review change: the items, in place of the role's (e.g. the homeowner's menu with one property) */
  items?: NavItem<RoleNavKey[R]>[];
  /** Override the `to` route per item key */
  paths?: Partial<Record<RoleNavKey[R], string>>;
  /** Items shown greyed out and not clickable */
  disabled?: RoleNavKey[R][];
  /** Review change: a small muted note after an item's label (e.g. "Account – Landlord") */
  itemNotes?: Partial<Record<RoleNavKey[R], string>>;
  /** Review change: a count at the end of an item (e.g. quotes waiting on Projects) */
  itemCounts?: Partial<Record<RoleNavKey[R], { count: number; label: string }>>;
  /** Tooltip on disabled items and a disabled Emergency row. Default "Not available yet" */
  disabledTitle?: string;
  /** Emergency row greyed out and not clickable */
  emergencyDisabled?: boolean;
  /** Review change: no Emergency row (the homeowner reports one from a property's Details) */
  hideEmergency?: boolean;
  /** Switcher card text; defaults per role from Figma */
  switcherLabel?: string;
  switcherValue?: string;
  onSwitcherClick?: () => void;
  switcherExpanded?: boolean;
  /** Review change: leave out the switcher card */
  hideSwitcher?: boolean;
  /** Emergency row (above the first item). Default route "/emergency" */
  emergencyTo?: string;
  onEmergency?: () => void;
  logoTo?: string;
  /** Review change: row(s) above the first item (e.g. the menu's search) */
  lead?: ReactNode;
  /** Review change: a row above the logo (Dashboard, Agent, Messages, Calendar and Search icons) */
  head?: ReactNode;
  /** Review change: the account switcher (folded: first, above the top row) */
  account?: ReactNode;
  /** Review change: folded to icons, with a tooltip per icon; `onToggleCollapsed` shows the panel button at the bottom */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Review change: icon buttons before the panel button (e.g. Dark Mode and Settings) */
  tools?: ReactNode;
  /** Review change: folded, it opens over the page while the pointer is on it (Settings → Side menu: Expand on hover) */
  hoverExpand?: boolean;
  /** Review change: the shortcut named in the panel button's tooltip */
  toggleShortcut?: string;
  className?: string;
};

/** HC/Web Side Nav (Figma 92:21097) — Role Homeowner/Landlord/Tenant × Active. 248px web app menu. */
export function WebSideNav<R extends AppRole = 'homeowner'>({
  role,
  switcherLabel,
  switcherValue,
  emergencyTo = '/emergency',
  onEmergency,
  emergencyDisabled = false,
  hideEmergency = false,
  disabledTitle,
  items: itemsProp,
  ...props
}: WebSideNavProps<R>) {
  const r = (role ?? 'homeowner') as AppRole;
  const items = itemsProp ?? (roleNavItems[r] as NavItem<RoleNavKey[R]>[]);
  return (
    <SideNavShell
      items={items}
      switcherLabel={switcherLabel ?? defaultSwitcher[r].label}
      switcherValue={switcherValue ?? defaultSwitcher[r].value}
      disabledTitle={disabledTitle}
      /* Review change: Emergency sits right under the last item (Account); it was above the first item, then pinned to
         the bottom (Figma) */
      trail={
        hideEmergency ? undefined : (
        <SideNavFooterItem
          label="Emergency"
          icon="caution"
          tone="emergency"
          to={emergencyTo}
          onClick={onEmergency}
          disabled={emergencyDisabled}
          disabledTitle={disabledTitle}
        />
        )
      }
      {...props}
    />
  );
}
