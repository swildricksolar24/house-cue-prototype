import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { isQuiet } from './_quiet';
import { QuietButtons, QuietList, type Quietable } from './_quiet-ui';
import './C79-portfolio-dashboard.css';
import './_appliance-flyout.css';

/**
 * Review change: what a record's flyout is made of, shared by appliances, tasks, quotes and projects
 * (_appliance-flyout.tsx, _task-flyout.tsx, _quote-flyout.tsx, _project-flyout.tsx): its heading, what needs you, its
 * facts and, on a quote, a few tabs. Each is a quick look over its list, with Visit Full Page at the bottom.
 */

/** Where the arrows go: the list's records, in the order it shows them */
export type GlanceNav = { noun: string; at: number; of: number; onMove: (to: number) => void };
/** One that isn't in the list as shown (a filter left it out, or it was opened from another) has no arrows */
export function glanceNav(noun: string, id: string, ids: string[], onGo: (id: string) => void): GlanceNav {
  const at = ids.indexOf(id);
  return at < 0 ? { noun, at: 0, of: 1, onMove: () => {} } : { noun, at, of: ids.length, onMove: (i) => onGo(ids[i]) };
}

export function GlanceHead({ icon, title, line, children }: { icon: ReactNode; title: string; line: string; /** Its status */ children?: ReactNode }) {
  return (
    <header className="hc-apf-head">
      {icon}
      <div>
        <h2 className="hc-h4">{title}</h2>
        <p className="hc-medium hc-muted">{line}</p>
        {children && <div className="hc-apf-pills">{children}</div>}
      </div>
    </header>
  );
}

/** Its name, status and number in the flyout's own bar (Flyout's `head`), so they stay in view as you scroll */
export function GlanceTitle({ title, line, children }: { title: string; line: string; /** Its status */ children?: ReactNode }) {
  return (
    <>
      <h2 className="hc-large-bold hc-apf-title" title={title}>
        {title}
      </h2>
      <div className="hc-apf-pills">
        {children}
        <span className="hc-small hc-muted">{line}</span>
      </div>
    </>
  );
}

export type Attention = { key: string; tone: Extract<StatusTone, 'danger' | 'warning' | 'info'>; icon: IconName; title: string; detail?: ReactNode; go?: string; onGo?: () => void; /** Buttons, when it can be done right here */ actions?: ReactNode; /** Snooze and Ignore (_quiet.ts) */ quiet?: Quietable; /** A task's own Snooze */ onSnooze?: () => void };

/** `children` come first: your agent's word on it, on a project */
export function NeedsCard({ title = 'Needs Your Attention', aside, items: all, calm, children }: { title?: string; /** At the right of the title */ aside?: ReactNode; items: Attention[]; /** Said when there's nothing; null for nothing at all */ calm?: string | null; children?: ReactNode }) {
  const id = useId();
  const items = all.filter((a) => !isQuiet(a.quiet?.now));
  return (
    <Card gap={3} aria-labelledby={id}>
      <div className="hc-apf-cardhead">
        <h3 id={id} className="hc-large-bold">
          {title}
        </h3>
        {aside}
      </div>
      {children}
      {items.length ? (
        <ul className={`hc-apf-list${children ? ' hc-apf-list--after' : ''}`}>
          {items.map((a) => (
            <li key={a.key} className="hc-apf-need">
              <span className={`hc-apf-need__icon hc-apf-need__icon--${a.tone}`} aria-hidden>
                <Icon name={a.icon} size={20} />
              </span>
              <div>
                <p className="hc-medium-semibold">{a.title}</p>
                {a.detail && <div className="hc-small hc-muted hc-apf-need__detail">{a.detail}</div>}
                {a.actions && <div className="hc-apf-actions hc-apf-need__actions">{a.actions}</div>}
                {(a.go || a.quiet || a.onSnooze) && (
                  <div className="hc-need-foot">
                    {a.go && (
                      <Button variant="secondary" size="small" onClick={a.onGo}>
                        {a.go}
                      </Button>
                    )}
                    {a.onSnooze && (
                      <Button variant="link" size="small" aria-haspopup="dialog" aria-label={`Snooze: ${a.title}`} onClick={a.onSnooze}>
                        Snooze
                      </Button>
                    )}
                    {a.quiet && <QuietButtons item={a.quiet} />}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : calm === null ? null : (
        <p className="hc-medium hc-apf-calm">
          <Icon name="success" size={20} /> {calm ?? 'Nothing needs you right now.'}
        </p>
      )}
      <QuietList items={all.flatMap((a) => a.quiet ?? [])} />
    </Card>
  );
}

export function GlanceCard({ title, aside, children }: { title: string; /** At the right of the title */ aside?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <Card gap={3} aria-labelledby={id}>
      <div className="hc-apf-cardhead">
        <h3 id={id} className="hc-large-bold">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </Card>
  );
}

export const Fact = ({ label, value, sub, wide }: { label: string; value: ReactNode; sub?: ReactNode; wide?: boolean }) => (
  <div className={wide ? 'hc-apf-facts__wide' : undefined}>
    <dt className="hc-small hc-muted">{label}</dt>
    <dd className="hc-medium">
      {value}
      {sub && <span className="hc-small hc-muted hc-apf-facts__sub">{sub}</span>}
    </dd>
  </div>
);

export type GlanceTab = { id: string; label: string; count?: number; content: ReactNode };
/** A flyout's tabs look like a page's (_page-tabs.tsx), but aren't kept in the address: the list under them has its own */
export function GlanceTabs({ label, tabs, current, onPick }: { label: string; tabs: GlanceTab[]; current: string; onPick: (id: string) => void }) {
  const id = useId();
  const tab = tabs.find((t) => t.id === current) ?? tabs[0];
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    // ← and → move between tabs here, not through the list
    (e.preventDefault(), e.stopPropagation());
    const to = tabs[(tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    onPick(to.id);
    document.getElementById(`${id}-${to.id}`)?.focus();
  };
  return (
    <>
      <div className="hc-c79-tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button key={t.id} id={`${id}-${t.id}`} type="button" role="tab" aria-selected={t === tab} aria-controls={`${id}-panel`} tabIndex={t === tab ? 0 : -1} className={`hc-c79-tab${t === tab ? ' is-selected' : ''}`} onClick={() => onPick(t.id)}>
            {t.label}
            {t.count !== undefined && <span className="hc-c79-tab__count">{t.count}</span>}
          </button>
        ))}
      </div>
      <div key={tab.id} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab.id}`} className="hc-apf-panel">
        {tab.content}
      </div>
    </>
  );
}
