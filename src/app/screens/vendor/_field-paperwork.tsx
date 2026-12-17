import { useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { getPaperwork, getTechQuoteLimit, savePaperwork, useProTeamChanged, type FieldDoc } from '../../prototype/proTeam';
import { FormDialog } from '../../shells/EditDialog';
import { ProCard } from './_pro-signup';
import './_field-paperwork.css';

/**
 * Review change (not in Figma): Quote and invoice from the field, on a job (V12). The technician on site uploads a
 * photo or PDF of their quote or invoice and types its total. A quote up to the business's limit (Crew management,
 * V25) goes straight to the homeowner; above it, it waits for the office to review. An invoice is added to the job for
 * the homeowner's sign-off. Each file can be removed or replaced. Kept for the tab (prototype/proTeam.ts).
 */
const STATUS: Record<FieldDoc['status'], { label: string; tone: StatusTone }> = {
  sent: { label: 'Sent to the homeowner', tone: 'success' },
  review: { label: 'Waiting for office review', tone: 'warning' },
  attached: { label: 'Added for sign-off', tone: 'info' },
};
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function FieldPaperwork({ job, by }: { job: string; by: string }) {
  useProTeamChanged();
  const paperwork = getPaperwork(job);
  const limit = getTechQuoteLimit();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<'quote' | 'invoice' | null>(null);
  const [file, setFile] = useState<string | null>(null);
  const pick = (k: 'quote' | 'invoice') => {
    setKind(k);
    if (input.current) {
      input.current.value = '';
      input.current.click();
    }
  };
  const slot = (k: 'quote' | 'invoice') => {
    const doc = paperwork[k];
    const label = k === 'quote' ? 'Quote' : 'Invoice';
    if (!doc)
      return (
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => pick(k)}>
          Upload {label}
        </Button>
      );
    return (
      <div className="hc-field-doc">
        <Icon name="document" size={20} />
        <span className="hc-field-doc__text">
          <span className="hc-medium-semibold">
            {label} · {money(doc.amount)}
          </span>
          <span className="hc-small hc-muted">
            {doc.name} · {doc.by} · {doc.on}
          </span>
          <StatusPill label={STATUS[doc.status].label} tone={STATUS[doc.status].tone} />
        </span>
        <span className="hc-field-doc__actions">
          <Button variant="link" size="small" onClick={() => pick(k)}>
            Replace
          </Button>
          <Button variant="link" size="small" onClick={() => savePaperwork(job, { ...paperwork, [k]: undefined })}>
            Remove
          </Button>
        </span>
      </div>
    );
  };
  return (
    <ProCard title="Quote and invoice from the field">
      <p className="hc-small hc-muted">
        Take a photo of a paper quote or invoice, or upload a PDF.{' '}
        {limit ? `Quotes up to ${money(limit)} go straight to the homeowner; above that, the office reviews them first.` : 'The office reviews every quote before it goes out.'}
      </p>
      {slot('quote')}
      {slot('invoice')}
      <input
        ref={input}
        type="file"
        accept="image/*,.pdf"
        hidden
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setFile(f.name);
        }}
      />
      {kind && file && (
        <FormDialog
          title={kind === 'quote' ? 'Upload quote' : 'Upload invoice'}
          description={`${file}. What’s the total?`}
          fields={[{ key: 'amount', label: 'Total', field: { kind: 'number', placeholder: '373' } }]}
          values={{ amount: '' }}
          submitLabel={kind === 'quote' ? 'Send Quote' : 'Add Invoice'}
          countsAsEdit={false}
          onSave={(v) => {
            const amount = Math.round(Number(v.amount) || 0);
            const status: FieldDoc['status'] = kind === 'invoice' ? 'attached' : amount <= limit ? 'sent' : 'review';
            savePaperwork(job, { ...paperwork, [kind]: { name: file, amount, by, on: today(), status } });
            setKind(null);
            setFile(null);
          }}
          onCancel={() => {
            setKind(null);
            setFile(null);
          }}
        />
      )}
    </ProCard>
  );
}
