import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { NumberStepper } from '../../../components/NumberStepper/NumberStepper';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { plural } from '../../format';
import { useAgentPaused } from '../../prototype/agentPaused';
import { QUOTE_FACTORS, type QuoteUnit } from '../../prototype/ownerJobs';
import { MAX_QUOTES, setQuoteDefaults, useQuoteDefaults, type QuoteDefaults } from '../../prototype/quoteDefaults';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { ChoiceChips } from './_task-fields';
import { OTHER_KIND as OTHER } from './_work-kinds';
import './_request-quotes.css';

/**
 * Review change (your usual quote choices): the questions Request Quotes asks every time, shared with the settings that
 * answer them once (prototype/quoteDefaults.ts): Settings (C34, Quotes) and Agent Preferences (C42) show QuoteChoiceRows.
 */

type V = Record<string, string>;

/** The saved quoteWindow: 0 = 24 hours, 1 = 12, 2 = 48 */
const WINDOWS = ['24 Hours', '12 Hours', '48 Hours'];
const UNITS: QuoteUnit[] = ['hours', 'days', 'weeks'];
export const COUNTS = Array.from({ length: MAX_QUOTES }, (_, i) => String(i + 1));

export const readTop = (v?: string) => (v ? v.split('|').filter((x) => QUOTE_FACTORS.includes(x)) : []);
export const byAgent = (v: V) => v.agent !== 'me';

/* ---------- Get Quotes Within, as the form keeps it ---------- */

type Window = Pick<QuoteDefaults, 'window' | 'within'>;
export const windowValues = ({ window, within }: Window): V => ({ window: within ? OTHER : WINDOWS[window], windowN: String(within?.n ?? ''), windowUnit: within?.unit ?? 'days' });
export const windowIn = (v: V): Window => ({ window: Math.max(0, WINDOWS.indexOf(v.window)), within: v.window === OTHER && Number(v.windowN) ? { n: Number(v.windowN), unit: v.windowUnit as QuoteUnit } : undefined });
export const windowText = ({ window, within }: Window) => (within ? plural(within.n, within.unit.slice(0, -1)) : WINDOWS[window].toLowerCase());

/** Get Quotes Within, with your own number under Other */
export function windowFields({ section, showIf = () => true }: { section?: string; showIf?: () => boolean } = {}): FormDialogField[] {
  return [
    { key: 'window', label: 'Get Quotes Within', section, showIf, field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="Get Quotes Within" options={[WINDOWS[1], WINDOWS[0], WINDOWS[2]]} value={value} onChange={onChange} keep /> } },
    {
      key: 'windowN',
      label: 'How Long',
      section,
      showIf: (v) => showIf() && v.window === OTHER,
      missingText: 'Enter a number, like 3.',
      field: {
        kind: 'custom',
        render: (value, onChange, v, error, set) => (
          <div className="hc-alert-other">
            <Input label="How Long" required inputMode="numeric" value={value} error={error} onValueChange={(x) => onChange(x.replace(/[^0-9]/g, '').replace(/^0+/, '').slice(0, 2))} />
            <ChipGroup role="radiogroup" aria-label="Hours, days or weeks" className="hc-task-chips hc-rq-units">
              {UNITS.map((u) => (
                <Chip key={u} size="small" role="radio" aria-checked={v.windowUnit === u} selected={v.windowUnit === u} onClick={() => set?.('windowUnit', u)}>
                  {u.charAt(0).toUpperCase() + u.slice(1)}
                </Chip>
              ))}
            </ChipGroup>
          </div>
        ),
      },
    },
    { key: 'windowUnit', label: 'windowUnit', optional: true, field: { kind: 'custom', render: () => null } },
  ];
}

/* ---------- what matters most ---------- */

/** At least your top three; any more you add count for less */
export const MIN_TOP = 3;
export const topMissing = 'Pick at least your top 3.';
export const topError = (v: string) => (readTop(v).length < MIN_TOP ? topMissing : undefined);

/** Numbered in the order you tap them, three or more (`any`: as many as you like); tap one again to take it off */
export function WhatMatters({ value, onChange, error, any = false, label }: { /** On its own, with no title above it: its label, with the required mark */ label?: string; value: string; onChange: (v: string) => void; error?: string; any?: boolean }) {
  const top = readTop(value);
  const toggle = (f: string) => onChange((top.includes(f) ? top.filter((x) => x !== f) : [...top, f]).join('|'));
  return (
    <div className="hc-task-field">
      {label && (
        <span className="hc-input__label">
          {label}
          <RequiredMark />
        </span>
      )}
      <ChipGroup role="group" aria-label={any ? 'What matters most, in order' : 'What matters most, at least three in order'} aria-invalid={!!error || undefined} tabIndex={error ? -1 : undefined} className="hc-task-chips">
        {QUOTE_FACTORS.map((f) => {
          const at = top.indexOf(f);
          return (
            <Chip key={f} size="small" aria-pressed={at >= 0} selected={at >= 0} aria-label={at >= 0 ? `${f}, number ${at + 1}` : f} className="hc-task-chip-lead" onClick={() => toggle(f)}>
              {at >= 0 && (
                <span className="hc-rq-rank" aria-hidden>
                  {at + 1}
                </span>
              )}
              {f}
            </Chip>
          );
        })}
      </ChipGroup>
      {error ? (
        <p className="hc-small hc-task-field__error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hc-small hc-muted" aria-live="polite">
          {top.length === 0 ? 'Tap the most important first.' : any ? 'Your agent keeps an eye on your top 3. Tap one to take it off.' : top.length < MIN_TOP ? `Pick ${MIN_TOP - top.length} more.` : top.length > MIN_TOP ? 'Your top 3 count the most. Tap one to take it off.' : 'That’s your top 3. Add more if they matter too, or tap one to take it off.'}
        </p>
      )}
    </div>
  );
}

/* ---------- who handles it ---------- */

/** `paused`: the agent can't take this one right now */
export function WhoHandles({ value, onChange, paused = false }: { value: string; onChange: (v: string) => void; paused?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Who handles it" className="hc-rq-who">
      <OptionCard icon="agent" title="My Agent Handles It" description={paused ? 'Your agent is paused right now.' : 'It finds vendors, answers their questions, follows up and compares the quotes. Uses 10 AI credits, only if a quote arrives.'} disabled={paused} selected={value !== 'me'} onClick={() => onChange('agent')} />
      <OptionCard icon="account" title="I’ll Handle It" description="It goes straight to the vendors you pick. You answer their questions and follow up." selected={value === 'me'} onClick={() => onChange('me')} />
    </div>
  );
}

/* ---------- on a quote: the same as your usual ones, or not ---------- */

/** What's picked on the form, as your usual choices. While you handle it there's no number, and a paused agent isn't your choice */
function choicesIn(v: V, usual: QuoteDefaults, paused: boolean): QuoteDefaults {
  return { count: byAgent(v) ? Number(v.count) : usual.count, top: readTop(v.top), agent: paused ? usual.agent : byAgent(v), ...windowIn(v) };
}
const sameChoices = (a: QuoteDefaults, b: QuoteDefaults) => a.count === b.count && a.agent === b.agent && a.top.join() === b.top.join() && windowText(a) === windowText(b);

/** At the end of the form, once something differs from your usual choices: keep them for the next quotes too */
export function UsualChoices({ v }: { v: V }) {
  const usual = useQuoteDefaults();
  const paused = useAgentPaused();
  const [saved, setSaved] = useState(false);
  const now = choicesIn(v, usual, paused);
  // Other with no number yet, or not three picked: nothing to keep
  if ((v.window === OTHER && !now.within) || topError(v.top)) return null;
  if (sameChoices(now, usual)) return saved ? <p className="hc-small hc-muted" role="status">Saved. New quotes start with these choices.</p> : null;
  return (
    <div className="hc-task-field">
      <p className="hc-small hc-muted">Start every new quote with what matters most here, this number of quotes, timing and who handles it?</p>
      <Button variant="link" size="small" className="hc-rq-more" onClick={() => (setQuoteDefaults(now), setSaved(true))}>
        Save as My Usual Choices
      </Button>
    </div>
  );
}

/* ---------- in settings ---------- */

type Editing = 'window' | 'top' | 'agent';
const TITLES: Record<Editing, string> = { window: 'How Soon You Want Quotes', top: 'What Matters Most', agent: 'Who Handles It' };

/** Your usual quote choices, each changed on its own */
export function QuoteChoiceRows() {
  const usual = useQuoteDefaults();
  const [editing, setEditing] = useState<Editing | null>(null);
  const custom = (key: string, render: (value: string, onChange: (v: string) => void) => ReactNode): FormDialogField => ({ key, label: TITLES[key as Editing], optional: true, field: { kind: 'custom', render } });
  const fields: Record<Editing, FormDialogField[]> = {
    window: windowFields(),
    top: [{ key: 'top', label: TITLES.top, missingText: topMissing, validate: topError, field: { kind: 'custom', render: (value, onChange, _v, error) => <WhatMatters label="Your Top 3 or More" value={value} onChange={onChange} error={error} /> } }],
    agent: [custom('agent', (value, onChange) => <WhoHandles value={value} onChange={onChange} />)],
  };
  const save = (v: V) => {
    if (editing === 'window') setQuoteDefaults(windowIn(v));
    if (editing === 'top') setQuoteDefaults({ top: readTop(v.top) });
    if (editing === 'agent') setQuoteDefaults({ agent: byAgent(v) });
    setEditing(null);
  };
  return (
    <>
      <QuoteCountStepper />
      <DetailRow label="Get quotes within" value={windowText(usual)} onAction={() => setEditing('window')} />
      <DetailRow label="What matters most" value={usual.top.length ? usual.top.map((f, i) => <span key={f} className="hc-rq-home">{`${i + 1}. ${f}`}</span>) : 'Not set'} actionLabel={usual.top.length ? 'Edit' : 'Add'} onAction={() => setEditing('top')} />
      <DetailRow label="Who handles it" value={usual.agent ? 'Your agent' : 'You'} onAction={() => setEditing('agent')} />
      {editing && (
        <FormDialog
          title={TITLES[editing]}
          description="Every new quote starts with this. You can change it on any quote."
          fields={fields[editing]}
          values={{ top: usual.top.join('|'), agent: usual.agent ? 'agent' : 'me', ...windowValues(usual) }}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}
    </>
  );
}

/** How many quotes a new request starts with; also on Agent budget (C07) */
export function QuoteCountStepper() {
  const { count } = useQuoteDefaults();
  return <NumberStepper title="Quotes per request" helper={`1–${MAX_QUOTES}. You can change it on any quote.`} value={count} onValueChange={(n) => setQuoteDefaults({ count: n })} min={1} max={MAX_QUOTES} />;
}
