import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { linkKey, linkLabel, linkPlace, linkType, type LinkKind, type TaskLink } from './_tasks';
import './_task-link-picker.css';

/**
 * Review change (tasks): Link, a button that opens a searchable list of what a task can be linked to (projects, service
 * plans, documents, budget items, appliances, rooms), grouped by kind; review change: buttons across the top show one kind at a time (All,
 * Projects, Service Plans…), with how many of each. Pick as many as you like: each one picked is ticked and listed under
 * it (LinkRows), with × to remove it. Used by Add Task and Edit Task, Request Quotes, Add Project and Edit
 * Project (LinksField, _job-fields.tsx), and by Linked To on a task's page. On a page it
 * drops down under the button; in a pop-up it opens in place (so it isn't cut off). Not a screen.
 */
export const LINK_ICON: Record<LinkKind, IconName> = { Appliance: 'devices', Room: 'house', Quote: 'quote', Project: 'orders', 'Service plan': 'service', Document: 'document', 'Budget item': 'dollar-sign', Task: 'tasks' };
/** The kinds a task links to here, in this order (its appliance has its own field) */
// Review change: Appliances can be linked too (any number, each removable), first in the list
// Review change: other tasks too, last
// Review change (rooms): and rooms, after the appliances in them. Tasks, quotes and projects all link to the same kinds
export const LINK_KINDS: LinkKind[] = ['Appliance', 'Room', 'Quote', 'Project', 'Service plan', 'Document', 'Budget item', 'Task'];
const KIND_HEAD: Record<LinkKind, string> = { Quote: 'Quotes', Project: 'Projects', 'Service plan': 'Service Plans', Document: 'Documents', 'Budget item': 'Budget Items', Appliance: 'Appliances', Room: 'Rooms', Task: 'Tasks' };

/** Everything to link to, in one list, with the links already made first when they aren't in it; `except`: the record itself */
export const linkChoices = (all: Record<LinkKind, TaskLink[]>, already: TaskLink[] = [], except?: string) => {
  const list = LINK_KINDS.flatMap((k) => all[k]).filter((l) => l.id !== except || (l.kind !== 'Quote' && l.kind !== 'Project'));
  return [...already.filter((l) => !list.some((x) => linkKey(x) === linkKey(l))), ...list];
};

export function LinkPicker({
  title,
  add = 'Add Link',
  options,
  chosen,
  onToggle,
  inline = false,
  open: openIn,
  onOpenChange,
}: {
  /** The title on the Link button's line (Links and how many) */
  title: ReactNode;
  /** The button's words, when a form has another Add Link (a web link) */
  add?: string;
  options: TaskLink[];
  /** The links already made (their linkKey) */
  chosen: string[];
  onToggle: (link: TaskLink, on: boolean) => void;
  inline?: boolean;
  /** Opened from elsewhere too (the page's Link To… action) */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [openOwn, setOpenOwn] = useState(false);
  const open = openIn ?? openOwn;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOpenOwn(o));
  const [query, setQuery] = useState('');
  // Review change: which kind the list shows (the buttons under the search)
  const [only, setOnly] = useState<LinkKind | 'all'>('all');
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return (setQuery(''), setOnly('all'));
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', away);
    window.setTimeout(() => box.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus({ preventScroll: inline }), 0);
    if (!inline) window.setTimeout(() => box.current?.querySelector('.hc-tlink-picker__panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 0);
    return () => document.removeEventListener('pointerdown', away);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const q = query.trim().toLowerCase();
  const matches = (o: TaskLink) => !q || `${linkLabel(o)} ${linkPlace(o) ?? ''} ${o.detail ?? ''} ${linkType(o)}`.toLowerCase().includes(q);
  const kinds = LINK_KINDS.filter((k) => options.some((o) => o.kind === k));
  const countOf = (k: LinkKind | 'all') => options.filter((o) => (k === 'all' || o.kind === k) && matches(o)).length;
  const groups = LINK_KINDS.filter((k) => only === 'all' || k === only)
    .map((k) => ({ kind: k, list: options.filter((o) => o.kind === k && matches(o)) }))
    .filter((g) => g.list.length);
  const close = () => (setOpen(false), box.current?.querySelector<HTMLElement>('.hc-tlink-picker__head .hc-button')?.focus());

  return (
    <div
      ref={box}
      className={['hc-tlink-picker', inline && 'hc-tlink-picker--inline'].filter(Boolean).join(' ')}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) (e.stopPropagation(), close());
      }}
    >
      <div className="hc-tlink-picker__head">
        {title}
        <Button variant="secondary" size="small" leadingIcon="link" aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined} onClick={() => setOpen(!open)}>
          {add}
        </Button>
      </div>
      {open && (
        <div id={`${id}-panel`} className="hc-tlink-picker__panel" role="group" aria-label="Link to">
          <Input type="search" label="Search what to link" hideLabel placeholder="Search appliances, rooms, projects, documents, tasks…" value={query} onValueChange={setQuery} />
          {kinds.length > 1 && (
            <ChipGroup role="radiogroup" aria-label="Show" className="hc-tlink-picker__kinds">
              {(['all', ...kinds] as const).map((k) => (
                <Chip key={k} size="small" role="radio" aria-checked={only === k} selected={only === k} onClick={() => setOnly(k)}>
                  {k === 'all' ? 'All' : KIND_HEAD[k]} <span className="hc-tlink-picker__n">{countOf(k)}</span>
                </Chip>
              ))}
            </ChipGroup>
          )}
          {groups.length === 0 ? (
            <p className="hc-small hc-muted hc-tlink-picker__empty">{options.length ? (q ? `Nothing matches “${query.trim()}”${only === 'all' ? '' : ` in ${KIND_HEAD[only]}`}.` : `No ${KIND_HEAD[only as LinkKind]} to link.`) : 'Nothing to link yet: no appliances, rooms, quotes, projects, service plans, documents, budget items or tasks.'}</p>
          ) : (
            <div className="hc-tlink-picker__list">
              {groups.map((g) => (
                <div key={g.kind} role="group" aria-labelledby={`${id}-${g.kind.replace(' ', '-')}`}>
                  <p id={`${id}-${g.kind.replace(' ', '-')}`} className="hc-small-semibold hc-muted hc-tlink-picker__group" hidden={only !== 'all'}>
                    {KIND_HEAD[g.kind]}
                  </p>
                  {g.list.map((o) => {
                    const on = chosen.includes(linkKey(o));
                    return (
                      <button key={linkKey(o)} type="button" className={['hc-tlink-picker__option hc-focus-ring', on && 'is-on'].filter(Boolean).join(' ')} aria-pressed={on} onClick={() => onToggle(o, !on)}>
                        <Icon name={LINK_ICON[o.kind]} size={20} />
                        <span className="hc-tlink-picker__text">
                          <span className="hc-medium">{linkLabel(o)}</span>
                          <LinkDetail l={o} />
                        </span>
                        <span className="hc-tlink-picker__tick" aria-hidden>
                          {on && <Icon name="check" size={16} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          <div className="hc-tlink-picker__foot">
            <span className="hc-small hc-muted">{chosen.length ? `${chosen.length} linked` : 'Pick as many as you like'}</span>
            <Button variant="tertiary" size="small" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The links made, one a row: icon, type and number, title and detail; the title opens it, × removes it */
export function LinkRows({ links, onOpen, onRemove, canRemove }: { links: TaskLink[]; onOpen?: (l: TaskLink) => void; onRemove: (l: TaskLink) => void; /** A link that comes with the task (its project's job) stays */ canRemove?: (l: TaskLink) => boolean }) {
  if (!links.length) return null;
  return (
    <ul className="hc-tlinks">
      {links.map((l) => (
        <li key={linkKey(l)} className="hc-tlinks__row">
          <span className="hc-tlinks__icon" aria-hidden>
            <Icon name={LINK_ICON[l.kind]} size={20} />
          </span>
          {onOpen ? (
            <button type="button" className="hc-tlinks__body hc-tlinks__body--open hc-focus-ring" onClick={() => onOpen(l)}>
              <LinkText l={l} />
            </button>
          ) : (
            <span className="hc-tlinks__body">
              <LinkText l={l} />
            </span>
          )}
          {(!canRemove || canRemove(l)) && (
            <button type="button" className="hc-tlinks__remove hc-focus-ring" aria-label={`Remove the link to ${l.title}`} title="Remove" onClick={() => onRemove(l)}>
              <Icon name="close" size={16} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function LinkText({ l }: { l: TaskLink }) {
  return (
    <>
      <span className="hc-small hc-muted">
        {linkType(l)}
        {l.ref ? ` · ${l.ref}` : ''}
      </span>
      <span className="hc-medium-semibold">{l.title}</span>
      {l.kind === 'Quote' && l.detail === 'Draft' ? <StatusPill label="Draft" tone="neutral" /> : <LinkDetail l={l} />}
    </>
  );
}

/** Review change (rooms): the line under a link's title: an appliance's room first, then its model */
function LinkDetail({ l }: { l: TaskLink }) {
  const place = linkPlace(l);
  if (!place && !l.detail) return null;
  return (
    <span className="hc-small hc-muted">
      {place && (
        <span className="hc-tlink-detail__place">
          <Icon name="house" size={16} />
          {place}
        </span>
      )}
      {place && l.detail && ' · '}
      {l.detail}
    </span>
  );
}
