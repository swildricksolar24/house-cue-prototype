import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { roleNavItems, type AppRole } from '../../components/TabBar/TabBar';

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
