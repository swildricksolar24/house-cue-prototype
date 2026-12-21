import { useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../Icon/Icon';
import './SectionNav.css';

export type SectionNavItem = {
  key: string;
  label: string;
  icon: IconName;
  /** A link… */
  to?: string;
  /** …or a button (it gets the row, e.g. to place a panel beside it) */
  onClick?: (row: HTMLElement) => void;
  /** A grey count at the end (a red dot on the icon when `alert`) */
  count?: number;
  /** For screen readers: what the count is ("4 waiting") */
  countLabel?: string;
  /** A red dot: something new */
  alert?: boolean;
  active?: boolean;
  /** For a button that opens something: whether it's open */
  expanded?: boolean;
  /** Danger: outlined in red (Report Emergency) */
  tone?: 'danger';
  /** Extra attributes on the row (e.g. data-suggest-trigger) */
  data?: Record<string, string>;
};

export type SectionNavGroup = { heading?: string; /** A line above the group (open or folded) */ rule?: boolean; items: SectionNavItem[] };

export type SectionNavConfig = {
  /** Names the menu for screen readers ("Property menu") */
  label: string;
  /** The section's name at the top (the property's address, Find a Pro…) */
  title: string;
  /** A small line under it */
  subtitle?: string;
  /** Shown at the top when the menu is folded to icons */
  icon: IconName;
  /** A link above the title, up a level (← All Properties) */
  back?: { label: string; to: string };
  /** Something under the title (e.g. a switcher) */
  extra?: ReactNode;
  /** In place of the title, subtitle and extra when open (a pull-down: the property switcher) */
  head?: ReactNode;
  groups: SectionNavGroup[];
  /** Pinned at the bottom, above the panel button */
  footer?: SectionNavItem[];
};

type Tip = { text: string; x: number; y: number };

/**
 * Review change (not in Figma): the section menu, a second side menu beside the main one while you're inside a section
 * (a property, Find a Pro, Settings, the pro's Jobs, Earnings and Account). It lists the section's pages and tools, with
 * the panel button at the bottom; folded, it's a strip of icons with their names in tooltips. The app shell keeps only
 * one of the two menus open at a time (shells/WebShell.tsx, prototype/sectionNav.ts).
 */
export function SectionNav({ config, collapsed, onToggle }: { config: SectionNavConfig; collapsed: boolean; onToggle: () => void }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const showTip = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (!el || (!collapsed && el.dataset.tipAlways == null)) return setTip(null);
    const r = el.getBoundingClientRect();
    setTip({ text: el.dataset.tip!, x: r.right + 8, y: r.top + r.height / 2 });
  };
  const hide = () => setTip(null);
  const row = (item: SectionNavItem) => {
    const className = ['hc-section-nav__item', item.active && 'is-active', item.tone === 'danger' && 'hc-section-nav__item--danger'].filter(Boolean).join(' ');
    const content = (
      <>
        <span className="hc-section-nav__icon">
          <Icon name={item.icon} size={20} />
          {item.alert && <span className="hc-section-nav__dot" aria-hidden />}
        </span>
        <span className="hc-section-nav__label">{item.label}</span>
        {item.count != null && item.count > 0 && (
          <span className="hc-section-nav__count">
            {item.countLabel ? (
              <>
                <span aria-hidden>{item.count}</span>
                <span className="hc-visually-hidden">, {item.countLabel}</span>
              </>
            ) : (
              item.count
            )}
          </span>
        )}
        {item.alert && <span className="hc-visually-hidden">, something new</span>}
      </>
    );
    const common = { className, 'data-tip': item.label, 'aria-current': item.active ? ('page' as const) : undefined, ...item.data };
    return (
      <li key={item.key}>
        {item.to ? (
          <Link to={item.to} {...common}>
            {content}
          </Link>
        ) : (
          <button type="button" {...common} aria-expanded={item.expanded} onClick={(e) => item.onClick?.(e.currentTarget)}>
            {content}
          </button>
        )}
      </li>
    );
  };
  const toggleTip = collapsed ? `Expand ${config.title}` : `Collapse ${config.title}`;
  return (
    <nav
      className={['hc-section-nav', collapsed && 'hc-section-nav--collapsed'].filter(Boolean).join(' ')}
      aria-label={config.label}
      onMouseOver={showTip}
      onMouseOut={hide}
      onFocus={showTip}
      onBlur={hide}
      onClick={hide}
      onScroll={hide}
    >
      <div className="hc-section-nav__head">
        {collapsed ? (
          <span className="hc-section-nav__head-icon" data-tip={config.title} aria-hidden>
            <Icon name={config.icon} size={20} />
          </span>
        ) : (
          <>
            {config.back && (
              <Link to={config.back.to} className="hc-section-nav__back hc-small hc-focus-ring">
                <Icon name="arrow-back" size={16} />
                {config.back.label}
              </Link>
            )}
            {config.head ?? (
              <>
                <p className="hc-section-nav__title">{config.title}</p>
                {config.subtitle && <p className="hc-small hc-muted hc-section-nav__subtitle">{config.subtitle}</p>}
                {config.extra}
              </>
            )}
          </>
        )}
      </div>
      {config.groups.map((g, i) => (
        <div key={g.heading ?? i} className="hc-section-nav__group">
          {g.heading && !collapsed && <p className="hc-section-nav__heading">{g.heading}</p>}
          {g.rule && i > 0 && <hr className="hc-section-nav__rule hc-section-nav__rule--full" />}
          {g.heading && !g.rule && collapsed && i > 0 && <hr className="hc-section-nav__rule" />}
          <ul className="hc-section-nav__items">{g.items.map(row)}</ul>
        </div>
      ))}
      <div className="hc-section-nav__spacer" />
      {config.footer && <ul className="hc-section-nav__items hc-section-nav__footer">{config.footer.map(row)}</ul>}
      <div className="hc-section-nav__toggle-row">
        <button type="button" className="hc-section-nav__toggle" onClick={onToggle} aria-expanded={!collapsed} aria-label={toggleTip} data-tip={toggleTip} data-tip-always="" aria-keyshortcuts="]">
          <Icon name={collapsed ? 'panel-expand' : 'panel-collapse'} size={20} />
        </button>
      </div>
      {tip &&
        createPortal(
          <span className="hc-side-nav__tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
            {tip.text}
          </span>,
          document.body,
        )}
    </nav>
  );
}
