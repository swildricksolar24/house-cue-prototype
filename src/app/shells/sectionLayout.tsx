import { useEffect, type CSSProperties } from 'react';
import { SectionNav, type SectionNavConfig } from '../../components/SectionNav/SectionNav';
import { toggleMainMenu, toggleSectionMenu, useSectionFocus } from '../prototype/sectionNav';

/** Typing in a field, or a pop-up open: the menu keys ([ and ]) do nothing */
export function menuKeyBlocked(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return true;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return true;
  return !!document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]');
}

/**
 * Review change: the app shell's two side menus (WebShell, and the pro app's ProAppWebPage). With a section menu
 * (`config`), the main menu is folded unless it's the open one (prototype/sectionNav.ts), the section menu gets its own
 * column, and ] folds or opens it. Without one, nothing changes. Returns the shell's extra class and column widths, the
 * main menu's folded state and panel button, and the section column to render after the main menu's.
 */
export function useSectionLayout(config: SectionNavConfig | null | undefined, main: { collapsed: boolean; toggle: () => void }) {
  const focus = useSectionFocus();
  const on = !!config;
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ']' || menuKeyBlocked(e)) return;
      e.preventDefault();
      toggleSectionMenu();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [on]);
  if (!config) return { sectioned: false, mainCollapsed: main.collapsed, toggleMain: main.toggle, className: '', style: undefined, column: null };
  const mainCollapsed = focus !== 'main';
  const sectionCollapsed = focus !== 'section';
  const style = {
    '--hc-main-col': mainCollapsed ? '80px' : 'var(--hc-web-menu)',
    '--hc-sec-col': sectionCollapsed ? 'var(--hc-section-rail)' : 'var(--hc-section-menu)',
  } as CSSProperties;
  return {
    sectioned: true,
    mainCollapsed,
    toggleMain: toggleMainMenu,
    className: 'hc-web-shell--sectioned',
    style,
    column: (
      <div className="hc-web-shell__seccol">
        <SectionNav config={config} collapsed={sectionCollapsed} onToggle={toggleSectionMenu} />
      </div>
    ),
  };
}
