import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import type { ExplainerKey } from '../../explainers';
import { DialogClose } from '../../shells/DialogClose';
import { ExplainedTitle } from '../../shells/Explainer';
import './_actions-rail.css';

/**
 * Review change (Actions always at the right edge): what you can do on a project, a quote or a task, on every one of its
 * tabs. The web has them in a column at the right (`ActionsColumn`, PageTabs' `side`): the next step, Message the Pro, then
 * the rest. Where the content needs the width (Compare, or a narrow window) the column is a slim strip of icons that opens
 * over the page. The phone has the next step and Message at the bottom of the screen, and More Actions (`PhoneActions`).
 * Buttons about one thing on the page (Verify, Approve $35) stay with that thing.
 */
/** `tab`: it only opens that tab, so it's left out while you're on it. `blocked`: why it can't be used yet ("2 subtasks pending") */
export type RailAction = { label: string; onClick: () => void; icon?: IconName; tab?: string; blocked?: string };
/** `group`: the heading it's under; rows with none come first */
export type ActionRow = RailAction & { icon: IconName; danger?: boolean; group?: string };
export type Rail = {
  /** The next step */
  main?: RailAction;
  /** Writing to the pro, in HouseCue (or how to reach a vendor who isn't on it) */
  message?: RailAction & { icon: IconName };
  rows: ActionRow[];
  /** The tab you're on */
  tab: string;
  /** The content needs the width: icons only */
  slim?: boolean;
  explainer?: ExplainerKey;
  /** Goes to what's blocking the next step */
  onBlocked?: () => void;
};

/** What to show on this tab, each thing once */
function shown({ main: m, message: msg, rows, tab }: Rail) {
  const here = (a?: RailAction) => !!a?.tab && a.tab === tab;
  const main = here(m) ? undefined : m;
  const message = msg?.label === main?.label ? undefined : msg;
  const seen = new Set([main?.label, message?.label]);
  return { main, message, rows: rows.filter((r) => !here(r) && !seen.has(r.label) && seen.add(r.label)) };
}

function Rows({ rows, onPick }: { rows: ActionRow[]; onPick?: () => void }) {
  const id = useId();
  if (!rows.length) return null;
  return (
    <>
      {[...new Set(rows.map((r) => r.group ?? ''))].map((g, i) => (
        <div key={g} role={g ? 'group' : undefined} aria-labelledby={g ? `${id}-${i}` : undefined}>
          {g && (
            <h3 id={`${id}-${i}`} className="hc-small-bold hc-rail__group">
              {g}
            </h3>
          )}
          <RowList rows={rows.filter((r) => (r.group ?? '') === g)} onPick={onPick} />
        </div>
      ))}
    </>
  );
}
function RowList({ rows, onPick }: { rows: ActionRow[]; onPick?: () => void }) {
  return (
    <ul className="hc-rail__rows">
      {rows.map((r) => (
        <li key={r.label}>
          <button type="button" className={['hc-rail__row hc-focus-ring', r.danger && 'hc-rail__row--danger'].filter(Boolean).join(' ')} disabled={!!r.blocked} onClick={() => (onPick?.(), r.onClick())}>
            <Icon name={r.icon} size={20} />
            <span className="hc-rail__text">
              <span className="hc-medium">{r.label}</span>
              {r.blocked && <span className="hc-small">{r.blocked}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function RailCard({ rail, onClose }: { rail: Rail; onClose?: () => void }) {
  const { main, message, rows } = shown(rail);
  const run = (a: RailAction) => () => (onClose?.(), a.onClick());
  const title = (
    <h2 id="hc-rail-title" className="hc-large-bold">
      Actions
    </h2>
  );
  return (
    <Card padding="large" gap={3} aria-labelledby="hc-rail-title" className="hc-rail__card">
      <div className="hc-rail__head">
        {rail.explainer ? <ExplainedTitle k={rail.explainer}>{title}</ExplainedTitle> : title}
        {onClose && <Button variant="tertiary" size="small" icon="close-small" aria-label="Close Actions" title="Close" onClick={onClose} />}
      </div>
      {(main || message) && (
        <div className="hc-rail__main">
          {main && (
            <Button fullWidth disabled={!!main.blocked} onClick={run(main)}>
              {main.label}
            </Button>
          )}
          {main?.blocked && (
            <Button variant="link" size="small" onClick={() => (onClose?.(), rail.onBlocked?.())}>
              {main.blocked}
            </Button>
          )}
          {message && (
            <Button fullWidth variant="secondary" leadingIcon={message.icon} onClick={run(message)}>
              {message.label}
            </Button>
          )}
        </div>
      )}
      <Rows rows={rows} onPick={onClose} />
    </Card>
  );
}

/** Icons only, each named on hover; the top one opens them all over the page */
function SlimRail({ rail }: { rail: Rail }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { main, message, rows } = shown(rail);
  const close = () => (setOpen(false), root.current?.querySelector<HTMLElement>('button')?.focus());
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('.hc-rail__over button')?.focus();
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const icon = (a: RailAction, variant: 'primary' | 'secondary' | 'tertiary', danger?: boolean) => {
    const name = a.blocked ? `${a.label}: ${a.blocked}` : a.label;
    return <Button key={a.label} variant={variant} icon={a.icon ?? 'check'} className={danger ? 'hc-rail__danger' : undefined} aria-label={name} title={name} disabled={!!a.blocked} onClick={a.onClick} />;
  };
  return (
    <div ref={root} onKeyDown={(e) => e.key === 'Escape' && open && (e.stopPropagation(), close())}>
      <div className="hc-rail__strip" role="group" aria-label="Actions">
        <Button variant="tertiary" icon="panel-expand" aria-label="Show all actions" title="Show All Actions" aria-expanded={open} onClick={() => setOpen(true)} />
        {main && icon(main, 'primary')}
        {message && icon(message, 'secondary')}
        {rows.map((r, i) => (
          <Fragment key={r.label}>
            {i > 0 && r.group !== rows[i - 1].group && <span className="hc-rail__line" aria-hidden />}
            {icon(r, 'tertiary', r.danger)}
          </Fragment>
        ))}
      </div>
      {open && (
        <div className="hc-rail__over">
          <RailCard rail={rail} onClose={close} />
        </div>
      )}
    </div>
  );
}

/** Under this the column would squeeze the page, so it's the strip */
const ROOM = 760;
/** The page's tab with Actions at its right */
export function ActionsColumn({ rail, children }: { rail: Rail; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = root.current!;
    const measure = () => setNarrow(el.clientWidth < ROOM);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const slim = rail.slim || narrow;
  return (
    <div ref={root} className={slim ? 'hc-railed hc-railed--slim' : 'hc-railed'}>
      <div className="hc-railed__main">{children}</div>
      <aside className="hc-rail" aria-label="Actions">
        {slim ? <SlimRail rail={rail} /> : <RailCard rail={rail} />}
      </aside>
    </div>
  );
}

/** The phone's bottom bar: the next step (or Message), Message, and More Actions with the rest */
export function PhoneActions({ rail }: { rail: Rail }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { main, message, rows } = shown(rail);
  const first = main ?? message;
  const more = () => setOpen(true);
  if (!first && !rows.length) return null;
  return (
    <div ref={root}>
      <BottomActions
        primaryLabel={first?.label ?? 'More Actions'}
        onPrimary={first?.onClick ?? more}
        primaryDisabled={!!first?.blocked}
        trailing={
          first && ((main && message) || rows.length > 0) ? (
            <>
              {main && message && <Button variant="secondary" icon={message.icon} aria-label={message.label} title={message.label} onClick={message.onClick} />}
              {rows.length > 0 && <Button variant="secondary" icon="more" aria-label="More Actions" title="More Actions" aria-haspopup="dialog" aria-expanded={open} onClick={more} />}
            </>
          ) : undefined
        }
        secondaryLabel={first?.blocked}
        onSecondary={rail.onBlocked}
      />
      {open && createPortal(<MoreSheet rows={rows} onClose={() => setOpen(false)} />, root.current?.closest('.hc-mobile-shell') ?? document.body)}
    </div>
  );
}

function MoreSheet({ rows, onClose }: { rows: ActionRow[]; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('.hc-rail__row')?.focus();
  }, []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') (e.stopPropagation(), onClose());
    if (e.key !== 'Tab' || !panel.current) return;
    const els = [...panel.current.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    const at = els.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && at <= 0) (e.preventDefault(), els[els.length - 1]?.focus());
    else if (!e.shiftKey && at === els.length - 1) (e.preventDefault(), els[0]?.focus());
  };
  return (
    <div className="hc-edit-dialog hc-edit-dialog--mobile hc-tabsheet" onKeyDown={onKeyDown}>
      <button type="button" className="hc-edit-dialog__scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={panel} className="hc-edit-dialog__panel" role="dialog" aria-modal="true" aria-labelledby="hc-rail-more">
        <span className="hc-edit-dialog__grabber" aria-hidden />
        <DialogClose onClick={onClose} />
        <h2 id="hc-rail-more" className="hc-h4">
          More Actions
        </h2>
        <Rows rows={rows} onPick={onClose} />
      </div>
    </div>
  );
}
