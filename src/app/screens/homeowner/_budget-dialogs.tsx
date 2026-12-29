import { useState } from 'react';
import { Input } from '../../../components/Input/Input';
import { FormDialog } from '../../shells/EditDialog';
import { editEstimate, MONTHS, saveFund, saveOwn, setAside, THIS_YEAR, type BudgetItem, type Fund, type OwnPlan } from './_budget-plan';
import { LinksField } from './_job-fields';
import { NotesField } from './_task-fields';
import { linkChoices } from './_task-link-picker';
import { readLinks, writeLinks } from './_task-smart';
import { linkKey, money, TODAY, useLinkables } from './_tasks';

/** Review change (Budget): its pop-ups: Add to Plan, an estimate's year and cost, what you put away, and Mark Paid */
type Done = { onDone: (message: string) => void; onCancel: () => void };

const NO_MONTH = 'Not Sure Yet';
const OFTEN = { '': 'Once', month: 'Every Month', year: 'Every Year' } as const;
const years = () => Array.from({ length: 11 }, (_, i) => String(THIS_YEAR + i));
const above0 = (v: string) => (Number(v.replace(/[$,]/g, '')) > 0 ? undefined : 'Enter an amount above $0.');
const num = (v: string) => Math.round(Number(v.replace(/[$,]/g, '')) * 100) / 100;
const monthOf = (v: string) => (v && v !== NO_MONTH ? MONTHS.indexOf(v) + 1 : undefined);
/** A month of this year that's gone isn't offered */
const whenFields = (yearLabel = 'Year') => [
  { key: 'year', label: yearLabel, field: { kind: 'select' as const, options: years() } },
  { key: 'month', label: 'Month', optional: true, field: { kind: 'select' as const, options: [NO_MONTH, ...MONTHS] } },
];

/** Add to Plan, or change one you added */
export function OwnPlanDialog({ fresh, was, onDone, onCancel }: { fresh: boolean; was?: OwnPlan } & Done) {
  const all = useLinkables();
  const options = linkChoices(all, was?.links);
  return (
    <FormDialog
      title={was ? 'Edit Plan' : 'Add to Plan'}
      description={was ? undefined : 'Anything you want to be ready for: a remodel, new furniture, a yearly fee. A rough number is fine.'}
      width="wide"
      sections={[
        { id: 'a', title: 'What It Is' },
        { id: 'b', title: 'When' },
      ]}
      fields={[
        { key: 'title', label: 'What is it?', section: 'a', field: { kind: 'text', placeholder: 'e.g. New kitchen counters' }, missingText: 'Say what it is.' },
        { key: 'amount', label: 'About how much?', section: 'a', field: { kind: 'number', placeholder: 'e.g. 5000' }, validate: above0 },
        { ...whenFields()[0], section: 'b' },
        { ...whenFields()[1], section: 'b' },
        { key: 'often', label: 'How often?', section: 'b', field: { kind: 'select', options: Object.values(OFTEN) } },
        { key: 'notes', label: 'Notes', section: 'a', optional: true, field: { kind: 'custom', render: (value, onChange) => <NotesField value={value} onChange={onChange} /> } },
        { key: 'links', label: 'Linked To', section: 'b', optional: true, field: { kind: 'custom', render: (value, onChange, v) => <LinksField label="Linked To" value={value} onChange={onChange} options={options} words={v.title ?? ''} /> } },
      ]}
      values={{ title: was?.title ?? '', amount: was ? String(was.amount) : '', year: String(was?.year ?? THIS_YEAR + 1), month: was?.month ? MONTHS[was.month - 1] : NO_MONTH, often: OFTEN[was?.repeat ?? ''], notes: was?.notes ?? '', links: writeLinks((was?.links ?? []).map(linkKey)) }}
      submitLabel={was ? 'Save' : 'Add to Plan'}
      onSave={(v) => {
        const keys = readLinks(v.links);
        const p: OwnPlan = {
          id: was?.id ?? `mine-${Date.now()}`,
          title: v.title.trim(),
          amount: num(v.amount),
          year: Number(v.year),
          month: monthOf(v.month),
          repeat: v.often === OFTEN.month ? 'month' : v.often === OFTEN.year ? 'year' : undefined,
          links: options.filter((l) => keys.includes(linkKey(l))),
          notes: v.notes.trim() || undefined,
        };
        saveOwn(fresh, p);
        onDone(was ? 'Saved.' : `Added ${p.title} to your plan.`);
      }}
      onCancel={onCancel}
    />
  );
}

/** The year and cost of one of the agent's estimates */
export function EstimateDialog({ fresh, i, onDone, onCancel }: { fresh: boolean; i: BudgetItem } & Done) {
  const month = Number(i.day.slice(5, 7));
  return (
    <FormDialog
      title={i.title}
      description={`The estimate is ${money(i.was!.amount)}, about ${i.was!.year}. Change it to what makes sense to you.`}
      fields={[{ key: 'amount', label: 'Cost', field: { kind: 'number' }, validate: above0 }, ...whenFields()]}
      values={{ amount: String(i.amount), year: i.day.slice(0, 4), month: i.day.endsWith('-15') ? MONTHS[month - 1] : NO_MONTH }}
      onSave={(v) => {
        const amount = num(v.amount);
        const year = Number(v.year);
        const m = monthOf(v.month);
        const same = amount === i.was!.amount && year === i.was!.year && !m;
        editEstimate(fresh, i.id, same ? null : { amount: amount === i.was!.amount ? undefined : amount, year: year === i.was!.year && !m ? undefined : year, month: m });
        onDone('Saved. Your totals are updated.');
      }}
      onCancel={onCancel}
    />
  );
}

const SavedField = ({ value, error, onChange }: { value: string; error?: string; onChange: (v: string) => void }) => <Input label="Put Away So Far" required type="number" placeholder="e.g. 1200" value={value} error={error} onValueChange={onChange} />;

/** What's put away so far and each month */
export function FundDialog({ fresh, plan, fund, onDone, onCancel }: { fresh: boolean; plan: BudgetItem[]; fund?: Fund } & Done) {
  const [saved, setSaved] = useState(fund?.saved ?? 0);
  const need = setAside(plan, { saved });
  return (
    <FormDialog
      title="Set Money Aside"
      description={
        need.count
          ? `${need.count === 1 ? 'One big thing' : `${need.count} big things`} in the next five years come to ${money(need.total)}. Keep the money in your own bank account. HouseCue only keeps track of the numbers.`
          : 'Nothing big is coming in the next five years. Keep the money in your own bank account. HouseCue only keeps track of the numbers.'
      }
      fields={[
        { key: 'saved', label: 'Put away so far', field: { kind: 'custom', render: (value, onChange, _v, error) => <SavedField value={value} error={error} onChange={(v) => (onChange(v), setSaved(num(v || '0') || 0))} /> }, validate: (v) => (num(v) >= 0 ? undefined : 'Enter a number, or 0.') },
        { key: 'monthly', label: 'What you put away each month', optional: true, field: { kind: 'number', placeholder: need.monthly ? `Suggested: ${need.monthly}` : 'e.g. 100' }, validate: (v) => (num(v) >= 0 ? undefined : 'Enter a number, or 0.') },
      ]}
      values={{ saved: String(fund?.saved ?? ''), monthly: fund?.monthly === undefined ? '' : String(fund.monthly) }}
      after={
        need.monthly > 0 && (
          <p className="hc-medium hc-budget__suggest" role="status">
            <strong>{money(need.monthly)} a month</strong> would cover it{need.forItem ? `, in time for “${need.forItem.title}” in ${need.forItem.day.slice(0, 4)}` : ''}.
          </p>
        )
      }
      onSave={(v) => {
        saveFund(fresh, { saved: num(v.saved || '0'), monthly: v.monthly === '' ? undefined : num(v.monthly) });
        onDone('Saved.');
      }}
      onCancel={onCancel}
    />
  );
}

/** One you added that's been paid for: it moves to Spent This Year */
export function PaidDialog({ fresh, p, onDone, onCancel }: { fresh: boolean; p: OwnPlan } & Done) {
  return (
    <FormDialog
      title="Mark as Paid"
      description={`${p.title} leaves your plan and counts in Spent This Year.`}
      fields={[
        { key: 'amount', label: 'What it cost', field: { kind: 'number' }, validate: above0 },
        { key: 'date', label: 'Date paid', field: { kind: 'date' }, validate: (v) => (v > TODAY ? 'Pick today or an earlier day.' : undefined) },
      ]}
      values={{ amount: String(p.amount), date: TODAY }}
      submitLabel="Mark as Paid"
      onSave={(v) => {
        saveOwn(fresh, { ...p, paid: { amount: num(v.amount), date: v.date } });
        onDone(`${p.title} is paid.`);
      }}
      onCancel={onCancel}
    />
  );
}
