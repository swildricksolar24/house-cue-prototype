import { createContext, useContext, useLayoutEffect, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { EXPLAINERS, type ExplainerKey } from '../explainers';
import { useExplainerMode } from '../prototype/explainer';
import './Explainer.css';

/**
 * Review change: one Explainer mode snippet (prototype/explainer.ts): a short line, under a page title, card heading or
 * field, that says what it's for. Plain muted text (no icon), so it reads as part of the page. Shows only while
 * Explainer mode is on; the words come from explainers.ts.
 */
export function Explainer({ k, className }: { k: ExplainerKey; className?: string }) {
  const on = useExplainerMode();
  if (!on || !EXPLAINERS[k]) return null;
  return (
    <p className={['hc-explainer hc-small', className].filter(Boolean).join(' ')} data-explainer={k}>
      {EXPLAINERS[k]}
    </p>
  );
}

/**
 * A title and its snippet as one block, so the snippet sits right under the title (4px) whatever the gap around it, and
 * a button beside the title (Add Property, New project) stays beside the pair. Use it wherever a title has a snippet.
 */
export function ExplainedTitle({ k, children, className }: { k: ExplainerKey; children: ReactNode; className?: string }) {
  return (
    <div className={['hc-explained', className].filter(Boolean).join(' ')}>
      {children}
      <Explainer k={k} />
    </div>
  );
}

/**
 * Review change: a property tab's snippet goes under the tab's own title when it has one (Appliances, Tasks, Projects,
 * Rooms and Materials). C95 gives each tab its key with TabExplainerProvider; a screen wraps its title in TabTitle, which
 * shows the tab's snippet under it and tells the page, so the page doesn't also show it at the top of the tab. Outside a
 * property tab TabTitle shows the title alone.
 */
type TabExplainerValue = { k: ExplainerKey; setTitled: Dispatch<SetStateAction<number>> };
const TabExplainerContext = createContext<TabExplainerValue | null>(null);

export function TabExplainerProvider({ k, setTitled, children }: TabExplainerValue & { children: ReactNode }) {
  return <TabExplainerContext.Provider value={{ k, setTitled }}>{children}</TabExplainerContext.Provider>;
}

export function TabTitle({ children }: { children: ReactNode }) {
  const tab = useContext(TabExplainerContext);
  const setTitled = tab?.setTitled;
  useLayoutEffect(() => {
    if (!setTitled) return;
    setTitled((n) => n + 1);
    return () => setTitled((n) => n - 1);
  }, [setTitled]);
  if (!tab) return <>{children}</>;
  return <ExplainedTitle k={tab.k}>{children}</ExplainedTitle>;
}

/** The words alone (for a field's helper line), or nothing while Explainer mode is off */
export function useExplainer(k: ExplainerKey): string | undefined {
  return useExplainerMode() ? EXPLAINERS[k] : undefined;
}
