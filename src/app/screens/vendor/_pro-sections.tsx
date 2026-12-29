import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { FormDialog } from '../../shells/EditDialog';
import { projectMoney as money, type Project } from '../homeowner/_project-data';
import { SplitList } from '../homeowner/_project-pay';
import type { WorkSection } from '../homeowner/_project-state';
import { canSplit, proposeSplit, takeBackSplit } from '../homeowner/_project-watch';
import { amountsOf, MAX_SECTIONS, placed, sectionsKey, splitError, suggestSections } from '../homeowner/_sections';
import '../../questions/questions.css';
import { ProCard } from './_pro-signup';

/**
 * Review change (sections for review and payment, homeowner/_sections.ts): where the pro splits a job into sections, each
 * with its work and its share of the price, or keeps one payment at the end. On a quote it's part of what the homeowner
 * chooses; on a job they've won, the homeowner agrees to it first; on a template it's a start for the next job.
 */
type Item = { id: string; text: string };

const read = (v: string): WorkSection[] => {
  try {
    return JSON.parse(v) as WorkSection[];
  } catch {
    return [];
  }
};

/** How many sections, their names and shares, and which work is in each */
export function SectionsDialog({ start, items, price, note, submitLabel, onSave, onCancel }: { start: WorkSection[]; items: Item[]; /** Unset: a template */ price?: number; note: string; submitLabel: string; onSave: (list: WorkSection[]) => void; onCancel: () => void }) {
  const most = Math.min(MAX_SECTIONS, items.length);
  return (
    <FormDialog
      title="Sections and Payments"
      description={note}
      width="wide"
      fields={[
        {
          key: 'list',
          label: 'Sections',
          validate: (v) => splitError(read(v)),
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error) => {
              const list = read(value);
              const set = (next: WorkSection[]) => onChange(JSON.stringify(next));
              const edit = (id: string, patch: Partial<WorkSection>) => set(list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
              const move = (item: string, to: string) => set(list.map((s) => ({ ...s, items: s.id === to ? items.filter((x) => x.id === item || s.items.includes(x.id)).map((x) => x.id) : s.items.filter((x) => x !== item) })));
              const sum = list.reduce((n, s) => n + (s.share || 0), 0);
              const amounts = price && sum === 100 ? amountsOf(list, price) : [];
              return (
                <div className="hc-secform">
                  <ChipGroup role="radiogroup" aria-label="How many payments">
                    {Array.from({ length: most }, (_, i) => i + 1).map((n) => {
                      const on = (list.length || 1) === n;
                      return (
                        <Chip key={n} role="radio" aria-checked={on} selected={on} onClick={() => !on && set(n === 1 ? [] : suggestSections(items, n))}>
                          {n === 1 ? 'One Payment' : `${n} Sections`}
                        </Chip>
                      );
                    })}
                  </ChipGroup>
                  {!list.length ? (
                    <p className="hc-medium">You’re paid once they’ve checked all the work and signed off.</p>
                  ) : (
                    <>
                      <div className="hc-secform__block">
                        <h3 className="hc-medium-semibold">Name Each Section and Its Share</h3>
                        {list.map((s, i) => (
                          <div key={s.id} className="hc-secform__row">
                            <Input label={`Section ${i + 1}`} required value={s.name} onValueChange={(name) => edit(s.id, { name })} />
                            <Input label="Share %" required type="number" value={s.share ? String(s.share) : ''} onValueChange={(v) => edit(s.id, { share: Math.max(0, Math.round(Number(v) || 0)) })} />
                            {price ? <span className="hc-medium-semibold hc-secform__amount">{amounts[i] === undefined ? '' : money(amounts[i])}</span> : null}
                          </div>
                        ))}
                        <div className={`hc-secform__sum${sum === 100 ? '' : ' hc-secform__sum--off'}`} aria-live="polite">
                          <span className="hc-medium">{sum === 100 ? 'Total' : `${Math.abs(100 - sum)}% ${sum < 100 ? 'left to share out' : 'too much'}`}</span>
                          <span className="hc-medium-semibold">
                            {sum}%{price ? ` of ${money(price)}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="hc-secform__block">
                        <h3 className="hc-medium-semibold">Which Work Is in Each</h3>
                        {items.map((x) => (
                          <div key={x.id} className="hc-secform__item">
                            <p className="hc-medium">{x.text}</p>
                            <Select label={`Section for: ${x.text}`} hideLabel options={list.map((s, i) => ({ value: s.id, label: s.name.trim() || `Section ${i + 1}` }))} value={list.find((s) => s.items.includes(x.id))?.id ?? list[list.length - 1].id} onValueChange={(to) => move(x.id, to)} />
                          </div>
                        ))}
                      </div>
                      <p className="hc-small hc-muted">They check a section’s work before it’s paid. The last one is paid when they sign off, and 10% of each waits 30 days after the job.</p>
                    </>
                  )}
                  {error && (
                    <p className="hc-small hc-qa-error" role="alert" aria-invalid tabIndex={-1}>
                      {error}
                    </p>
                  )}
                </div>
              );
            },
          },
        },
      ]}
      values={{ list: JSON.stringify(start.length ? placed(start, items) : []) }}
      submitLabel={submitLabel}
      onSave={(v) => onSave(read(v.list).map((s) => ({ ...s, name: s.name.trim() })))}
      onCancel={onCancel}
    />
  );
}

/** On a job you've won: how it's split now, and the split waiting for their OK */
export function JobSections({ p, say }: { p: Project; say: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!p.price || p.payDirect || p.phase < 2) return null;
  const can = canSplit(p);
  const asked = can ? p.mine.plan?.proposed : undefined;
  const now = p.sections;
  return (
    <ProCard
      title="Sections and Payments"
      aside={
        can && (
          <Button variant="secondary" size="small" leadingIcon="edit" onClick={() => setOpen(true)}>
            {asked ? 'Change What You Asked' : now.length ? 'Change Sections' : 'Set Sections'}
          </Button>
        )
      }
    >
      {p.mine.plan?.wantsSections && !asked && <p className="hc-medium">The homeowner asked to pay by section. Set yours, and they’ll say yes or no.</p>}
      {asked && (
        <div className="hc-split-ask">
          <div className="hc-proj-card-head">
            <p className="hc-medium-semibold">{asked.length ? `You asked for ${asked.length} sections` : 'You asked for one payment at the end'}</p>
            <StatusPill label="Waiting for Their OK" tone="warning" />
          </div>
          {asked.length > 0 && <SplitList sections={asked} items={p.scope} price={p.price} total={p.total} />}
          <div>
            <Button size="small" variant="secondary" onClick={() => (takeBackSplit(p), say('Taken back. The payment stays as it was.'))}>
              Take It Back
            </Button>
          </div>
        </div>
      )}
      {now.length ? (
        <>
          <p className="hc-small hc-muted">Finish every item in a section and they’re asked to check it. You’re paid for it once they approve; the last one when they sign off.</p>
          <SplitList sections={now} items={p.scope} price={p.price} total={p.total} states={now} />
        </>
      ) : (
        !asked && <p className="hc-medium">One payment of {money(p.total)}, once they’ve checked all the work and signed off.{can ? ' On a longer job, split it into sections so you’re paid as you go.' : ''}</p>
      )}
      {open && (
        <SectionsDialog
          start={asked ?? now}
          items={p.scope}
          price={p.price}
          note="The homeowner agrees to it first. The price stays the same."
          submitLabel="Ask for Their OK"
          onSave={(list) => {
            setOpen(false);
            // The one you have already: nothing to ask
            if (sectionsKey(list) === sectionsKey(now) && list.every((s, i) => s.items.join() === now[i].items.join())) return asked && takeBackSplit(p);
            proposeSplit(p, list);
            say('Asked. It changes once they say yes.');
          }}
          onCancel={() => setOpen(false)}
        />
      )}
    </ProCard>
  );
}

/** On a quote or a template: the same, saved as you set it */
export function SectionsCard({ list, items, price, intro, disabled, onSave, plain }: { list: WorkSection[]; items: Item[]; price?: number; intro?: string; disabled?: boolean; onSave: (list: WorkSection[]) => void; /** Inside another card */ plain?: boolean }) {
  const [open, setOpen] = useState(false);
  const few = items.length < 2;
  const button = !disabled && !few && (
    <Button variant="secondary" size="small" leadingIcon="edit" onClick={() => setOpen(true)}>
      {list.length ? 'Change Sections' : 'Set Sections'}
    </Button>
  );
  const body = (
    <>
      {intro && <p className="hc-small hc-muted">{intro}</p>}
      {list.length ? <SplitList sections={list} items={items} price={price || undefined} /> : <p className="hc-medium">One payment, once they’ve checked all the work and signed off.{few && !disabled ? ' Add at least two work items to split it.' : ''}</p>}
      {open && <SectionsDialog start={list} items={items} price={price || undefined} note={price === undefined ? 'A start for the next job. You can change it on each one.' : 'It’s part of your quote. If they choose you, they’ve agreed to it.'} submitLabel="Use This Split" onSave={(next) => (setOpen(false), onSave(next))} onCancel={() => setOpen(false)} />}
    </>
  );
  if (!plain)
    return (
      <ProCard title="Sections and Payments" aside={button}>
        {body}
      </ProCard>
    );
  return (
    <div className="hc-secform__block">
      <div className="hc-proj-card-head">
        <h3 className="hc-medium-semibold">Sections and Payments</h3>
        {button}
      </div>
      {body}
    </div>
  );
}
