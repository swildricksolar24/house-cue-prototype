import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { propertyAddressNow } from '../../prototype/homeNickname';
import { PRO_NAME } from '../../standing/store';
import { AddPaymentDialog } from '../../shells/AddPaymentDialog';
import { FormDialog } from '../../shells/EditDialog';
import '../../questions/questions.css';
import '../../standing/standing.css';
import { isoLabel, projectMoney as money, PROJECT_TODAY, type Project } from './_project-data';
import type { LoggedPayment, WorkSection } from './_project-state';
import { canSplit, isVerified, proposeSplit, record, splitAsk } from './_project-watch';
import { tellVendors } from './_request-changes';
import { amountsOf, placed, suggestSections, type Section } from './_sections';
import { AttachmentsEditor, attachmentsValue, readAttachments } from './_task-attachments';
import './_project-pay.css';

/**
 * Review change (payments on a project): what you can do about the money. With a pro on HouseCue it's all paid from the hold
 * on your card: say yes to how they split it (_sections.ts), approve a section once you've checked it, pay early for work
 * you've verified, change the card, add a tip. HouseCue doesn't log cash or checks for them, as those aren't protected. With
 * a vendor who isn't on HouseCue you pay them yourself, and Log a Payment keeps track of it.
 */
type Pad = 'medium' | 'large';
type Done = { onDone: (message: string) => void; onCancel: () => void };

/** A sample pro answers after a moment; Copperwick does it from their side (V12) */
export const proAnswers = (p: Project, f: () => void) => p.pro && p.pro.name !== PRO_NAME && window.setTimeout(f, 2500);

/* ---------------- The split ---------------- */

const STATE: Record<Section['state'], { label: string; tone: StatusTone }> = {
  paid: { label: 'Paid', tone: 'success' },
  ready: { label: 'Checked', tone: 'info' },
  check: { label: 'To Check', tone: 'warning' },
  open: { label: 'Not Done Yet', tone: 'neutral' },
};
export const SectionPill = ({ s }: { s: Section }) => <StatusPill {...STATE[s.state]} />;

/** Each section: its work, its share and what that comes to */
export function SplitList({ sections, items, price, total, states }: { sections: WorkSection[]; items: { id: string; text: string }[]; /** Unset: a template, with no price yet */ price?: number; total?: number; states?: Section[] }) {
  const amounts = price ? amountsOf(sections, price, total) : [];
  return (
    <ol className="hc-split">
      {placed(sections, items).map((s, i) => {
        const now = states?.find((x) => x.id === s.id);
        return (
          <li key={s.id}>
            <div className="hc-split__text">
              <p className="hc-medium-semibold">
                {i + 1}. {s.name}
              </p>
              <p className="hc-small hc-muted">{s.items.map((id) => items.find((x) => x.id === id)?.text).join(' · ')}</p>
              {!!price && !!total && total > price && i === sections.length - 1 && <p className="hc-small hc-muted">With {money(total - price)} of extra work you both agreed</p>}
            </div>
            <div className="hc-split__side">
              <span className="hc-medium-semibold">{price ? `${money(amounts[i])} · ${s.share}%` : `${s.share}%`}</span>
              {now && <SectionPill s={now} />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const setPlan = (p: Project, title: string, plan: { sections?: WorkSection[]; proposed?: undefined; wantsSections?: boolean }, detail?: string) => record(p, { by: 'you', title, detail }, (s) => ({ ...s, plan: { ...s.plan, ...plan } }));

/** Payments: one payment at the end or by section, and the pro's new split waiting for your OK */
export function SplitCard({ p, padding, onSay }: { p: Project; padding: Pad; onSay: (message: string) => void }) {
  const ask = splitAsk(p);
  if (!p.pro || !p.price || p.payDirect || p.phase < 2 || (!p.sections.length && !canSplit(p))) return null;
  const pro = p.pro.name;
  const answer = (yes: boolean) => {
    tellVendors(p, [yes ? (ask!.length ? 'Agreed to be billed by section.' : 'Agreed to one payment at the end.') : 'Said no to the new payment split. It stays as agreed.']);
    setPlan(p, yes ? (ask!.length ? `Agreed to pay in ${ask!.length} parts` : 'Agreed to one payment at the end') : 'Said no to the new payment split', { ...(yes ? { sections: ask } : {}), proposed: undefined });
    onSay(yes ? (ask!.length ? 'Agreed. You check and approve each section before it’s paid.' : 'Agreed. It’s one payment, when you sign off.') : 'The payment stays as you agreed it.');
  };
  const askFor = () => {
    tellVendors(p, ['Could you split the work into sections, so I can check and pay for each one?']);
    setPlan(p, 'Asked to split the work into sections', { wantsSections: true });
    onSay(`Asked ${pro}. You’ll see their split here.`);
    proAnswers(p, () => proposeSplit(p, suggestSections(p.scope, p.scope.length > 4 ? 3 : 2)));
  };
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pay-split">
      <h2 id="hc-pay-split" className="hc-large-bold">
        How It’s Paid
      </h2>
      {ask && (
        <div className="hc-split-ask">
          <p className="hc-medium-semibold">{ask.length ? `${pro} would like to be paid in ${ask.length} parts` : `${pro} would like one payment at the end`}</p>
          {ask.length > 0 && <SplitList sections={ask} items={p.scope} price={p.price} total={p.total} />}
          <p className="hc-small">{ask.length ? 'The price stays the same. Nothing is paid before you’ve checked that part, and the last 10% still waits 30 days.' : 'Nothing is paid until you’ve checked it all and signed off.'}</p>
          <div className="hc-proj-row">
            <Button size="small" onClick={() => answer(true)}>
              {ask.length ? 'Agree to This Split' : 'Agree to One Payment'}
            </Button>
            <Button size="small" variant="secondary" onClick={() => answer(false)}>
              {p.sections.length ? 'Keep the Sections' : 'Keep One Payment'}
            </Button>
          </div>
        </div>
      )}
      {p.sections.length ? (
        <>
          {ask && <h3 className="hc-medium-semibold">What You Have Now</h3>}
          <p className="hc-medium">In {p.sections.length} parts. Each is paid once you’ve checked its work and approved it, the last one when you sign off.</p>
          <SplitList sections={p.sections} items={p.scope} price={p.price} total={p.total} states={p.sections} />
        </>
      ) : (
        <>
          <p className="hc-medium">{ask ? 'Now it’s one payment, ' : 'One payment, '}after you’ve checked all the work and signed off.</p>
          {!ask && (
            <div>
              <Button variant="secondary" size="small" disabled={p.mine.plan?.wantsSections} onClick={askFor}>
                {p.mine.plan?.wantsSections ? 'Waiting for Their Split' : 'Ask to Pay by Section'}
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/* ---------------- Paying from the hold ---------------- */

const ninety = (n: number) => Math.round(n * 0.9);

/** Approve a section you've checked, and pay for it */
export function SectionDialog({ p, s, onDone, onCancel }: { p: Project; s: Section } & Done) {
  return (
    <FormDialog
      title={`Approve ${s.name} and pay ${money(s.amount)}?`}
      description={`You checked ${s.items.length === 1 ? 'its one item' : s.items.length === 2 ? 'both of its items' : `all ${s.items.length} of its items`}.`}
      fields={[]}
      values={{}}
      submitLabel={`Approve and Pay ${money(s.amount)}`}
      onSave={() => {
        tellVendors(p, [`Approved ${s.name}. ${money(ninety(s.amount))} is on its way.`]);
        record(p, { by: 'you', title: `Approved ${s.name} and paid ${money(s.amount)}` }, (x) => ({ ...x, paid: [...(x.paid ?? []), s.id] }));
        onDone(`Approved. ${money(ninety(s.amount))} goes to ${p.pro!.name} now.`);
      }}
      onCancel={onCancel}
    >
      <PayFacts p={p} amount={s.amount} />
    </FormDialog>
  );
}

const PayFacts = ({ p, amount }: { p: Project; amount: number }) => (
  <ul className="hc-proj-dialog-list">
    <li className="hc-medium">
      <Icon name="credit-card" size={20} /> Paid from the hold on your {p.money.method}. The other {money(p.money.due - amount)} stays on hold.
    </li>
    <li className="hc-medium">
      <Icon name="dollar-sign" size={20} /> {money(ninety(amount))} goes to the pro now; {money(amount - ninety(amount))} waits until 30 days after the job, in case something comes back.
    </li>
  </ul>
);

/** With one payment: how much of the price the work you've verified comes to, less what you've paid */
export function earlyMost(p: Project): number {
  if (p.stage !== 'in-progress' || p.sections.length || !p.scope.length || p.payDirect) return 0;
  const total = p.total - p.money.logged;
  return Math.max(0, Math.round((total * p.scope.filter((s) => isVerified(p, s)).length) / p.scope.length) - (total - p.money.due));
}

/** Pay part of it now, for the work you've verified */
export function EarlyDialog({ p, onDone, onCancel }: { p: Project } & Done) {
  const most = earlyMost(p);
  const n = p.scope.filter((s) => isVerified(p, s)).length;
  return (
    <FormDialog
      title={`Pay ${p.pro!.name} Early`}
      description={`You’ve verified ${n} of ${p.scope.length} items, so you can pay up to ${money(most)} now. You don’t have to: it’s all paid when you sign off.`}
      fields={[{ key: 'amount', label: 'Amount', field: { kind: 'number', placeholder: String(most) }, validate: (v) => (!(Number(v) > 0) ? 'Enter an amount above $0.' : Number(v) > most ? `Up to ${money(most)}, for the work you’ve verified.` : undefined), helper: `90% goes to them now. The other 10% waits until 30 days after the job.` }]}
      values={{ amount: String(most) }}
      submitLabel="Pay Now"
      onSave={(v) => {
        const amount = Number(v.amount);
        tellVendors(p, [`Paid ${money(amount)} early for the work so far. ${money(ninety(amount))} is on its way.`]);
        record(p, { by: 'you', title: `Paid ${money(amount)} early`, detail: `For ${n} of ${p.scope.length} items verified` }, (s) => ({ ...s, early: [...(s.early ?? []), amount] }));
        onDone(`${money(ninety(amount))} goes to ${p.pro!.name} now. The rest stays on hold.`);
      }}
      onCancel={onCancel}
    />
  );
}

const TIPS = [10, 20, 40];
/** Once it's done: all of it goes to the pro */
export function TipDialog({ p, onDone, onCancel }: { p: Project } & Done) {
  return (
    <FormDialog
      title={`Add a Tip for ${p.pro!.name}`}
      description={`It’s charged to your ${p.money.method}. All of it goes to them; HouseCue takes no fee.`}
      fields={[
        {
          key: 'pick',
          label: 'A quick pick',
          optional: true,
          field: {
            kind: 'custom',
            render: (_v, _c, values, _e, set) => (
              <ChipGroup role="group" aria-label="Quick amounts">
                {TIPS.map((t) => (
                  <Chip key={t} size="small" selected={values.amount === String(t)} onClick={() => set?.('amount', String(t))}>
                    {money(t)}
                  </Chip>
                ))}
              </ChipGroup>
            ),
          },
        },
        { key: 'amount', label: 'Tip amount', field: { kind: 'number', placeholder: 'e.g. 20' }, validate: (v) => (Number(v) >= 1 && Number(v) <= 500 ? undefined : 'Enter an amount from $1 to $500.') },
      ]}
      values={{ amount: '', pick: '' }}
      submitLabel="Add the Tip"
      onSave={(v) => {
        const tip = Number(v.amount);
        tellVendors(p, [`Added a ${money(tip)} tip. Thank you!`]);
        record(p, { by: 'you', title: `Added a ${money(tip)} tip` }, (s) => ({ ...s, tip }));
        onDone(`${money(tip)} tip sent to ${p.pro!.name}.`);
      }}
      onCancel={onCancel}
    />
  );
}

/** The ones in Payment Methods (C30) */
const CARDS = ['Visa ending 4242', 'Mastercard ending 5100', 'Amex ending 3007'];
/** Which card holds what isn't paid yet */
export function CardDialog({ p, onDone, onCancel }: { p: Project } & Done) {
  const [adding, setAdding] = useState(false);
  const now = p.money.method;
  const move = (card: string) => {
    if (card === now) return onCancel();
    record(p, { by: 'you', title: `Changed the card to ${card}`, detail: `${money(p.money.held)} is held on it now` }, (s) => ({ ...s, card }));
    onDone(`${money(p.money.held)} is held on your ${card} now. The hold on your ${now} is released.`);
  };
  if (adding) return <AddPaymentDialog homeAddress={propertyAddressNow()} onAdd={(m) => move(m.title.replace(' •• ', ' ending '))} onCancel={() => setAdding(false)} />;
  return (
    <FormDialog
      title="Change the Card"
      description={`${money(p.money.held)} moves to the card you pick, and the hold on your ${now} is released. Nothing is charged.`}
      fields={[{ key: 'card', label: 'Hold it on', otherField: false, field: { kind: 'select', options: [...new Set([now, ...CARDS])] } }]}
      values={{ card: now }}
      submitLabel="Change Card"
      extraAction={{ label: 'Add a Card', variant: 'secondary', onClick: () => setAdding(true) }}
      onSave={(v) => move(v.card)}
      onCancel={onCancel}
    />
  );
}

/* ---------------- Paying them yourself (Tracking Only) ---------------- */

const HOW = ['Cash', 'Check', 'Card', 'Bank Transfer', 'Payment App', 'Other'];
/** Something you paid a vendor who isn't on HouseCue; `was`: changing one */
export function LogPaymentDialog({ p, was, onDone, onCancel }: { p: Project; was?: LoggedPayment } & Done) {
  const left = p.total - p.money.logged + (was?.amount ?? 0);
  return (
    <FormDialog
      title={was ? 'Edit Payment' : 'Log a Payment'}
      description={`For your own records. You pay ${p.pro?.name ?? 'them'} yourself, so HouseCue can’t protect or refund it.`}
      fields={[
        { key: 'amount', label: 'Amount', field: { kind: 'number', placeholder: left > 0 ? `e.g. ${left}` : 'e.g. 100' }, validate: (v) => (Number(v) > 0 ? undefined : 'Enter an amount above $0.'), helper: p.price ? (left > 0 ? `${money(left)} left of the ${money(p.total)} you agreed` : `You’ve already paid the ${money(p.total)} you agreed`) : undefined },
        { key: 'date', label: 'Date paid', field: { kind: 'date' }, validate: (v) => (v > PROJECT_TODAY ? 'Pick today or an earlier day.' : undefined) },
        { key: 'how', label: 'How you paid', field: { kind: 'select', options: HOW } },
        { key: 'what', label: 'What it was for', optional: true, field: { kind: 'text', placeholder: 'e.g. Deposit, or materials' } },
        { key: 'files', label: 'Receipt', optional: true, field: { kind: 'custom', render: (value, onChange) => <AttachmentsEditor label="Receipt or Photo of the Check" value={readAttachments(value)} onChange={(list) => onChange(attachmentsValue(list))} /> } },
      ]}
      values={{ amount: was ? String(was.amount) : '', date: was?.date ?? PROJECT_TODAY, how: was?.how ?? '', what: was?.what ?? '', files: was?.files?.length ? attachmentsValue(was.files) : '' }}
      submitLabel={was ? 'Save' : 'Log Payment'}
      onSave={(v) => {
        const pay: LoggedPayment = { id: was?.id ?? `pay-${Date.now()}`, amount: Number(v.amount), date: v.date, how: v.how, what: v.what || undefined, files: readAttachments(v.files) };
        record(p, { by: 'you', title: `${was ? 'Changed a payment' : 'Logged a payment'}: ${money(pay.amount)}`, detail: [pay.how, isoLabel(pay.date), pay.what].filter(Boolean).join(' · ') }, (s) => ({ ...s, payments: was ? s.payments?.map((x) => (x.id === was.id ? pay : x)) : [...(s.payments ?? []), pay] }));
        onDone(`${money(pay.amount)} ${was ? 'saved' : 'logged'}.${pay.files?.length ? ' The receipt is in Documents.' : ''}`);
      }}
      onCancel={onCancel}
    />
  );
}

/** Payments on Tracking Only: agreed, paid and left, then each payment you logged */
export function LoggedCard({ p, padding, onLog, onSay }: { p: Project; padding: Pad; onLog: () => void; onSay: (message: string) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const list = p.mine.payments ?? [];
  const was = list.find((x) => x.id === editing);
  const left = p.total - p.money.logged;
  const remove = (x: LoggedPayment) => (record(p, { by: 'you', title: `Removed a payment: ${money(x.amount)}` }, (s) => ({ ...s, payments: s.payments?.filter((y) => y.id !== x.id) })), onSay(`Removed the ${money(x.amount)} payment.`));
  const fact = (label: string, value: ReactNode) => (
    <div>
      <dt className="hc-small hc-muted">{label}</dt>
      <dd className="hc-h4">{value}</dd>
    </div>
  );
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pay-logged">
      <div className="hc-proj-card-head">
        <h2 id="hc-pay-logged" className="hc-large-bold">
          What You’ve Paid
        </h2>
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={onLog}>
          Log a Payment
        </Button>
      </div>
      <dl className="hc-proj-money">
        {fact('Price', p.price ? money(p.total) : 'Not set')}
        {fact('Paid', money(p.money.logged))}
        {p.price ? fact(left < 0 ? 'Over the Price' : 'Left to Pay', money(Math.abs(left))) : null}
      </dl>
      {list.length ? (
        <ul className="hc-given">
          {[...list]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((x) => (
              <li key={x.id}>
                <Icon name="dollar-sign" size={20} />
                <div className="hc-given__text">
                  <p className="hc-medium-semibold">{money(x.amount)}</p>
                  <p className="hc-small hc-muted">{[isoLabel(x.date), x.how, x.what, x.files?.length && plural(x.files.length, 'file')].filter(Boolean).join(' · ')}</p>
                </div>
                <Tools name={`${money(x.amount)} payment`} onEdit={() => setEditing(x.id)} onRemove={() => remove(x)} />
              </li>
            ))}
        </ul>
      ) : (
        <p className="hc-medium hc-muted">Nothing logged yet. Add each payment you make, with its receipt.</p>
      )}
      <p className="hc-small hc-muted">You pay {p.pro?.name ?? 'them'} yourself, so these payments aren’t protected.{p.closed ? '' : ' To pay through HouseCue, invite them to join first.'}</p>
      {was && <LogPaymentDialog p={p} was={was} onDone={(m) => (setEditing(null), onSay(m))} onCancel={() => setEditing(null)} />}
    </Card>
  );
}

/** Edit and Remove on a row that's yours */
export function Tools({ name, onEdit, onRemove }: { name: string; onEdit?: () => void; onRemove: () => void }) {
  return (
    <span className="hc-given__tools">
      {onEdit && <Button variant="tertiary" size="small" icon="edit" aria-label={`Edit: ${name}`} title="Edit" onClick={onEdit} />}
      <Button variant="tertiary" size="small" icon="delete" aria-label={`Remove: ${name}`} title="Remove" onClick={onRemove} />
    </span>
  );
}
