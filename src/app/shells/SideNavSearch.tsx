import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { roleNavItems, type AppRole } from '../../components/TabBar/TabBar';
import { useSideNavCollapsed } from '../../components/WebSideNav/WebSideNav';
import { useNewUser } from '../prototype/newUser';
import { screenPath } from '../prototype/journeys';
import { homeItemsFor } from '../screens/homeowner/_items';
import { itemPath } from '../screens/homeowner/_home-links';
import { loadRooms } from '../screens/homeowner/_rooms';
import { rolePaths } from './navPaths';
import './SideNavSearch.css';

type Result = { key: string; label: string; kind: string; icon: IconName; to: string };

/**
 * Review change: the side menu's search is an icon in the top row, after Calendar (was a search bar above the menu's
 * items). It opens a small pop-up beside it (under it with the menu open, to its right when folded) with the search box
 * focused: it finds the menu's pages and, for a homeowner, the home's rooms and appliances; picking one opens it (↑ ↓ to
 * move, Enter to open, Esc or a click outside closes it).
 */
export function SideNavSearchButton({ role }: { role: AppRole }) {
  const collapsed = useSideNavCollapsed();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const r = button.current?.getBoundingClientRect();
    if (r) setPos(collapsed ? { left: r.right + 8, top: r.top } : { left: r.left, top: r.bottom + 6 });
  }, [open, collapsed]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        className={['hc-side-nav__toggle', open && 'is-active'].filter(Boolean).join(' ')}
        onClick={() => setOpen((o) => !o)}
        aria-label="Search"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-tip="Search"
      >
        <Icon name="search" size={20} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={pop} className="hc-side-search-pop" role="dialog" aria-label="Search" style={{ left: pos.left, top: pos.top }}>
            <SearchBox role={role} onDone={close} />
          </div>,
          document.body,
        )}
    </>
  );
}

/** The search box and its results, in the pop-up */
function SearchBox({ role, onDone }: { role: AppRole; onDone: () => void }) {
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  useEffect(() => {
    input.current?.focus();
  }, []);

  // Everything searchable, built when the search opens (rooms and appliances can change during the visit)
  const all = useMemo<Result[]>(() => {
    if (!open) return [];
    const paths = rolePaths[role] as Record<string, string>;
    const pages: Result[] = (roleNavItems[role] as { key: string; label: string; icon: IconName }[]).map((i) => ({
      key: `page-${i.key}`,
      label: i.label,
      kind: 'Page',
      icon: i.icon,
      to: paths[i.key],
    }));
    if (role !== 'homeowner') return pages;
    const rooms: Result[] = loadRooms(fresh).map((r) => ({
      key: `room-${r.id}`,
      label: r.name,
      kind: 'Room',
      icon: 'house',
      to: `${screenPath('C64', 'homeowner')}?room=${r.id}`,
    }));
    const items: Result[] = homeItemsFor(fresh).map((i) => ({ key: `item-${i.id}`, label: i.name, kind: 'Appliance', icon: 'devices', to: itemPath(i.id) }));
    return [...pages, ...rooms, ...items];
  }, [open, role, fresh]);

  const q = query.trim().toLowerCase();
  const results = q ? all.filter((r) => r.label.toLowerCase().includes(q)).slice(0, 8) : [];
  const showList = open && q.length > 0;

  const go = (r: Result) => {
    setQuery('');
    setOpen(false);
    onDone();
    navigate(r.to);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!results.length) return;
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length);
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onDone();
    }
  };

  return (
    <div className="hc-side-search">
      <label className="hc-side-search__box">
        <Icon name="search" size={20} />
        <input
          ref={input}
          type="search"
          className="hc-side-search__input"
          placeholder="Search"
          aria-label="Search pages, rooms and appliances"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
        />
      </label>
      {showList && (
        <ul id={listId} className="hc-side-search__list" role="listbox" aria-label="Search results">
          {results.length === 0 ? (
            <li className="hc-side-search__empty">No matches</li>
          ) : (
            results.map((r, i) => (
              <li
                key={r.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? 'hc-side-search__option is-active' : 'hc-side-search__option'}
                // Before the box's blur closes the list
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(r);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <Icon name={r.icon} size={16} />
                <span className="hc-side-search__label">{r.label}</span>
                <span className="hc-side-search__kind">{r.kind}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
