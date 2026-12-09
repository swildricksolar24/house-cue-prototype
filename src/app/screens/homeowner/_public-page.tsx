import type { ReactNode } from 'react';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { SiteFooter } from '../../shells/SiteFooter';
import { Card } from '../../../components/Card/Card';
import './_public-page.css';

/**
 * Shared layout for the signed-out pages opened from the top bar (review change: "all four pages from the top nav
 * should look the same"): How it works and For Pros (C39 ?view=…), Membership (C28 ?visitor=1) and Help
 * (C32 ?visitor=1). Web: top bar, then one centred 1024px column (same as the landing page) with a Back button (→ landing page C39), title,
 * lede, the page content and the landing footer. Mobile: app bar with back, same content.
 * Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 */
export function PublicPage({ title, lede, children }: { title: string; lede?: ReactNode; children: ReactNode }) {
  const { device } = usePrototype();
  const flow = useFlow();
  const back = () => flow.go('C39');
  const footer = <SiteFooter />;

  if (device === 'mobile') {
    return (
      <MobileShell className="hc-public-mobile" header={{ title, onBack: back }}>
        {lede && <p className="hc-large hc-muted">{lede}</p>}
        {children}
        {footer}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="marketing" className="hc-public">
      <button type="button" className="hc-public__back" onClick={back}>
        <span className="hc-public__back-icon" aria-hidden />
        Back
      </button>
      <h1 className="hc-h1">{title}</h1>
      {lede && <p className="hc-large hc-muted">{lede}</p>}
      {children}
      {footer}
    </WebShell>
  );
}

// Review change: SiteFooter moved to shells/SiteFooter.tsx (signed-in web pages use it too); re-exported here
export { SiteFooter };

/** Bordered card used for every block on these pages */
export function PublicCard({ children, featured = false }: { children: ReactNode; featured?: boolean }) {
  return (
    <Card className={featured ? 'hc-public-card hc-public-card--featured' : 'hc-public-card'} padding="large" gap={3}>
      {children}
    </Card>
  );
}

/** Steps stacked top to bottom, each a card with a number badge, title and body (How it works, For Pros) */
export function NumberedCards({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ol className="hc-public-steps">
      {items.map((s, i) => (
        <Card key={s.title} className="hc-public-card hc-public-step" as="li" padding="large" gap={3}>
          <span className="hc-public-step__num" aria-hidden>
            {i + 1}
          </span>
          <span className="hc-public-step__text">
            <span className="hc-large-bold">{s.title}</span>
            <span className="hc-medium hc-muted">{s.body}</span>
          </span>
        </Card>
      ))}
    </ol>
  );
}

/** Main call to action with an optional small note under it */
export function PublicCta({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="hc-public-cta">
      {children}
      {note && <p className="hc-small hc-muted">{note}</p>}
    </div>
  );
}
