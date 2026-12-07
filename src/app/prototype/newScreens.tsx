import { Link } from 'react-router-dom';
import { journeys, screenPath } from './journeys';
import { useFlow } from './flow';

/**
 * Review change: screens built from the "still to build" list (homeowner and shared gaps, Dec 2026) show a small "New"
 * message at the bottom of the page, so reviewers can tell them apart. Prototype only; take a code out of the list once
 * it has been reviewed.
 */
export const NEW_SCREENS = new Set(['C01', 'X01', 'X02', 'X03', 'X04', 'X06', 'X07', 'C88', 'C92', 'C93']);

export function NewScreenNote() {
  const { step } = useFlow();
  if (!NEW_SCREENS.has(step.code)) return null;
  return (
    <p className="hc-proto-new hc-small" role="status" aria-label={`${step.code} ${step.label}: a new screen, not reviewed yet`}>
      <span className="hc-proto-new__tag">New</span>
      {step.code} · not reviewed yet
    </p>
  );
}

/**
 * Review change: the new homeowner pages, listed on the Prototype shortcuts card while you're signed in as the
 * homeowner, so each can be opened in one click. `search` opens the page with sample data. Review
 * change: C01 Splash and welcome (reached from the landing page's Get started) and C93 Is this yours? (from the
 * Documents banner), C92 DIY safety (Do it myself on an electrical task), X01 Empty states and X02 Loading and skeletons are no longer listed.
 */
const HOMEOWNER_NEW: { code: string; search?: string }[] = [
  { code: 'X03' },
  { code: 'X04' },
  { code: 'X06' },
  { code: 'X07' },
];

const stepLabel = (code: string) => {
  for (const j of journeys.homeowner) {
    const s = j.steps.find((x) => x.code === code);
    if (s) return s.label;
  }
  return code;
};

export function NewPagesList({ current }: { current?: string }) {
  const list = HOMEOWNER_NEW.filter((p) => NEW_SCREENS.has(p.code));
  if (!list.length) return null;
  return (
    <details className="hc-proto-demo__new" open>
      {/* Review change: titled "Other pages", no New pill (was "New" + "New pages (n)") */}
      <summary className="hc-small">Other pages ({list.length})</summary>
      <ul>
        {list.map((p) => (
          <li key={p.code}>
            <Link
              to={`${screenPath(p.code, 'homeowner')}${p.search ?? ''}`}
              className="hc-small"
              aria-current={p.code === current ? 'page' : undefined}
            >
              <span className="hc-proto-demo__new-code">{p.code}</span> {stepLabel(p.code)}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
