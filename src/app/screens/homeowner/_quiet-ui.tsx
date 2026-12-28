import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { plural } from '../../format';
import { isQuiet, quietText, snoozeFor, type Quiet } from './_quiet';
import './_quiet.css';

/** Review change (Snooze and Ignore, _quiet.ts): the buttons on anything that needs you, and what's been put away */

/** Something that needs you: `leave` says what stays as it is while it's quiet */
export type Quietable = { id: string; text: string; leave?: string; now?: Quiet; set: (q: Quiet | null) => void };

const SNOOZES: [string, number][] = [
  ['Tomorrow', 1],
  ['3 Days', 3],
  ['1 Week', 7],
  ['1 Month', 30],
];
export function SnoozeChoices({ onPick }: { onPick: (q: Quiet) => void }) {
  return (
    <div className="hc-quiet-for">
      <span className="hc-small hc-muted">Remind me in</span>
      <ChipGroup aria-label="Remind me in">
        {SNOOZES.map(([label, days]) => (
          <Chip key={label} size="small" onClick={() => onPick(snoozeFor(days))}>
            {label}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );
}

/** Snooze and Ignore, after what it asks you to do; `icons`: a clock and an ×, beside a row that's a link */
export function QuietButtons({ item, icons }: { item: Quietable; icons?: boolean }) {
  const [picking, setPicking] = useState(false);
  if (icons)
    return (
      <>
        <Button variant="tertiary" size="small" icon="clock" title="Snooze" aria-expanded={picking} aria-label={`Snooze: ${item.text}`} onClick={() => setPicking((x) => !x)} />
        <Button variant="tertiary" size="small" icon="close-small" title="Ignore" aria-label={`Ignore: ${item.text}`} onClick={() => item.set({})} />
        {picking && <SnoozeChoices onPick={item.set} />}
      </>
    );
  return (
    <>
      <Button variant="link" size="small" aria-expanded={picking} aria-label={`Snooze: ${item.text}`} onClick={() => setPicking((x) => !x)}>
        Snooze
      </Button>
      <Button variant="link" size="small" aria-label={`Ignore: ${item.text}`} onClick={() => item.set({})}>
        Ignore
      </Button>
      {picking && <SnoozeChoices onPick={item.set} />}
    </>
  );
}

/**
 * What's quiet: one put away just now shows what that means, with Bring Back; the rest wait behind "2 snoozed or ignored ·
 * Show". `only`: just the new ones (a page's top), or just the line (its card, when the top already says it)
 */
export function QuietList({ items, only }: { items: Quietable[]; only?: 'new' | 'line' }) {
  const quiet = items.filter((x) => isQuiet(x.now));
  const [before] = useState(() => quiet.map((x) => x.id));
  const [open, setOpen] = useState(false);
  const fresh = only === 'line' ? [] : quiet.filter((x) => !before.includes(x.id));
  const rest = only === 'new' ? [] : quiet.filter((x) => !fresh.includes(x));
  const row = (x: Quietable, isNew: boolean) => (
    <li key={x.id} role={isNew ? 'status' : undefined}>
      <div>
        <p className="hc-small-semibold">{x.text}</p>
        <p className="hc-small hc-muted">
          {quietText(x.now!)}. {x.leave} {!x.now!.until && 'It comes back if something changes.'}
        </p>
      </div>
      <Button variant="link" size="small" autoFocus={isNew} aria-label={`Bring back: ${x.text}`} onClick={() => x.set(null)}>
        Bring Back
      </Button>
    </li>
  );
  if (!fresh.length && !rest.length) return null;
  const snoozed = rest.filter((x) => x.now!.until).length;
  const words = snoozed === rest.length ? `${snoozed} snoozed` : snoozed ? `${plural(rest.length, 'thing')} snoozed or ignored` : `${rest.length} ignored`;
  return (
    <div className="hc-quiet">
      {fresh.length > 0 && <ul className="hc-quiet__list">{fresh.map((x) => row(x, true))}</ul>}
      {rest.length > 0 && (
        <p className="hc-small hc-muted hc-quiet__line">
          {words}
          <span aria-hidden>·</span>
          <Button variant="link" size="small" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide' : 'Show'}
          </Button>
        </p>
      )}
      {open && rest.length > 0 && <ul className="hc-quiet__list">{rest.map((x) => row(x, false))}</ul>}
    </div>
  );
}
