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

/** The words alone (for a field's helper line), or nothing while Explainer mode is off */
export function useExplainer(k: ExplainerKey): string | undefined {
  return useExplainerMode() ? EXPLAINERS[k] : undefined;
}
