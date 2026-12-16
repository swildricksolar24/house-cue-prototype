import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { roleNavItems, type AppRole } from '../../components/TabBar/TabBar';
import { Icon } from '../../components/Icon/Icon';

/**
 * Review change: every signed-in web page below a main menu page starts with a breadcrumb (WebShell, layout "app"),
 * built from the page's menu section and its title (the page's h1): "<section> / <page title>", e.g. "Plan / Clean
 * dryer vent", the section a link. The main menu pages themselves (Home, Portfolio, Plan, Agent, Jobs, Account) have
 * none.
 * A page that draws its own breadcrumb (e.g. Portfolio / 1418 E Roosevelt St / Unit A, Home / Report an issue, a setup
 * step's Home / <step>) keeps it, and this one isn't shown.
 */
export function AutoBreadcrumb({ role, section, sectionPath }: { role: AppRole; section: string; sectionPath: string | undefined }) {
  const { pathname, search } = useLocation();
  // The slot sits at the top of the page's <main>; the page is read from there
  const slot = useRef<HTMLDivElement>(null);
  // Start hidden; the layout effect reads the page before it paints
  const [page, setPage] = useState<{ own: boolean; title: string | null }>({ own: true, title: null });

  useLayoutEffect(() => {
    const main = slot.current?.closest('main');
    if (!main) return;
    const read = () => {
      const own = !!main.querySelector('.hc-console-breadcrumb:not(.hc-auto-crumb)');
      const title = main.querySelector('h1')?.textContent?.trim() || null;
      setPage((p) => (p.own === own && p.title === title ? p : { own, title }));
    };
    read();
    // Pages change their title and content as you use them (a step, a filter, an opened property)
    const observer = new MutationObserver(read);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [pathname, search]);

  const items = roleNavItems[role] as { key: string; label: string }[];
  const label = items.find((i) => i.key === section)?.label ?? items[0]?.label ?? 'Home';
  const atSection = !!sectionPath && pathname === sectionPath.split('?')[0];
  // Review change: no breadcrumb on the main menu pages themselves (the menu already shows where you are)
  const show = !page.own && !atSection && !!page.title && page.title !== label;
  return (
    <div ref={slot} className="hc-auto-crumb-slot">
      {show && <ConsoleBreadcrumb className="hc-auto-crumb" parent={label} parentTo={sectionPath} current={page.title} />}
    </div>
  );
}

/**
 * Review change: the back arrow on pages with no breadcrumb (the main menu pages: Dashboard, My Home, Jobs…): it sits
 * just before the page title (the page's h1), which moves over to make room. Pages with a breadcrumb have the arrow at
 * its start instead (ConsoleBreadcrumb, BreadcrumbBackContext), so this shows only when there's none. Review change:
 * hidden on the menu's own pages (Dashboard, Property, Appliances, Settings, …; prototype/historyBack.ts isBasePage), and
 * on setup steps (they have their own Back and Save).
 */
export function TitleBack({ onBack, hidden }: { onBack: () => void; hidden: boolean }) {
  const { pathname, search } = useLocation();
  const button = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const main = button.current?.closest('main');
    if (!main || hidden) return setSpot(null);
    const read = () => {
      const h1 = main.querySelector('h1');
      if (!h1 || main.querySelector('.hc-console-breadcrumb')) return setSpot((s) => (s ? null : s));
      const box = main.getBoundingClientRect();
      const title = h1.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(h1).lineHeight) || title.height;
      const next = { top: Math.round(title.top - box.top + (Math.min(line, title.height) - 32) / 2), left: Math.round(title.left - box.left) };
      setSpot((s) => (s && s.top === next.top && s.left === next.left ? s : next));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    const resize = new ResizeObserver(read);
    resize.observe(main);
    return () => {
      observer.disconnect();
      resize.disconnect();
    };
  }, [pathname, search, hidden]);

  return (
    <button
      ref={button}
      type="button"
      className={spot ? 'hc-title-back hc-title-back--on' : 'hc-title-back'}
      style={spot ? { top: spot.top, left: spot.left } : undefined}
      aria-label="Back"
      title="Back"
      onClick={onBack}
      tabIndex={spot ? 0 : -1}
      aria-hidden={spot ? undefined : true}
    >
      <Icon name="arrow-back" size={20} />
    </button>
  );
}
