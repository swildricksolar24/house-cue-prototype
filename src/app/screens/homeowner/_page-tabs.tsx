import { useEffect, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePrototype } from '../../prototype/PrototypeContext';
import { SectionSwitcher } from '../../shells/SectionSwitcher';
import { SwipeSections } from '../../shells/SwipeSections';

/** `intro`: a line at the top of the tab's panel, before its content (review change: Explainer mode's snippet) */
/** Review change: the count can be text, e.g. a task's steps "2/5" */
/** `menuOnly`: a page of the side menu's Tools (Suggestions, People, Settings): not in the phone's tab row, where the icons by the title open it */
export type PageTab = { id: string; label: string; count?: number | string; content: ReactNode; intro?: ReactNode; menuOnly?: boolean };

/**
 * Review change: the tab row and tab content on a property's page and a unit's page (styles in C79's CSS). The chosen
 * tab is kept in the address (?tab=), so a reload or Back returns to it; arrow keys move between tabs; the chosen tab's
 * chip fades in and the content fades up.
 */
/** `menu`: the page's sections are also in its side menu (shells/SectionNav), which hides this row beside it on the web */
/** `side`: puts something beside the chosen tab on the web, the same on every tab (Actions, _actions-rail.tsx) */
export function PageTabs({ tabs, label, menu, side }: { tabs: PageTab[]; label: string; menu?: boolean; side?: (panel: ReactNode) => ReactNode }) {
  const [params, setParams] = useSearchParams();
  const mobile = usePrototype().device === 'mobile';
  const tab = tabs.find((t) => t.id === params.get('tab')) ?? tabs[0];
  // Review change: when the row is wider than the screen (a phone), the chosen tab scrolls into view
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = row.current;
    const chosen = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !chosen || list.scrollWidth <= list.clientWidth) return;
    const from = chosen.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
    list.scrollTo({ left: from - (list.clientWidth - chosen.offsetWidth) / 2, behavior: 'smooth' });
  }, [tab.id]);
  // The tabs in the row (arrow keys move among these)
  const row_ = tabs.filter((t) => !t.menuOnly);
  const pick = (id: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', id);
        return next;
      },
      { replace: true },
    );
  // Review change: on the phone, one section at a time with ‹ › and a sheet of them all (shells/SectionSwitcher.tsx), in
  // place of a tab row running off the screen
  const panel = (
    <div key={tab.id} id="hc-c79-tabpanel" role={mobile ? 'region' : 'tabpanel'} aria-labelledby={mobile ? undefined : `hc-c79-tab-${tab.id}`} aria-label={mobile ? tab.label : undefined} className="hc-c79-tabpanel">
      {tab.intro}
      {tab.content}
    </div>
  );
  if (mobile)
    return (
      <>
        <SectionSwitcher sections={row_.map((t) => ({ id: t.id, label: t.label, count: t.count }))} current={tab.id} onPick={pick} label={label} panelId="hc-c79-tabpanel" />
        {/* Review change: or swipe the content left and right (shells/SwipeSections.tsx) */}
        <SwipeSections index={row_.indexOf(tab)} count={row_.length} onGo={(i) => pick(row_[i].id)}>
          {panel}
        </SwipeSections>
      </>
    );
  return (
    <>
      <div ref={row} className={menu ? 'hc-c79-tabs hc-page-tabs--menu' : 'hc-c79-tabs'} role="tablist" aria-label={label}>
        {tabs.map((t) => {
          const selected = t.id === tab.id;
          const i = row_.indexOf(t);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`hc-c79-tab-${t.id}`}
              aria-selected={selected}
              aria-controls="hc-c79-tabpanel"
              tabIndex={selected ? 0 : -1}
              className={selected ? 'hc-c79-tab is-selected' : 'hc-c79-tab'}
              hidden={t.menuOnly}
              onClick={() => pick(t.id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                const next = row_[(i + (e.key === 'ArrowRight' ? 1 : row_.length - 1)) % row_.length];
                pick(next.id);
                document.getElementById(`hc-c79-tab-${next.id}`)?.focus();
              }}
            >
              {t.label}
              {t.count !== undefined && (typeof t.count === 'string' || t.count > 0) && <span className="hc-c79-tab__count">{t.count}</span>}
            </button>
          );
        })}
      </div>
      {side ? side(panel) : panel}
    </>
  );
}
