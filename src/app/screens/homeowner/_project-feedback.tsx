import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { FormDialog } from '../../shells/EditDialog';
import '../../questions/questions.css';
import '../../standing/standing.css';
import type { Project } from './_project-data';
import { proAnswers, Tools } from './_project-pay';
import type { ExtraAsk, ProFeedback } from './_project-state';
import { priceAsk, record, samplePrice } from './_project-watch';
import { tellVendors } from './_request-changes';
import { AttachmentsEditor, attachmentsValue, readAttachments } from './_task-attachments';

/**
 * Review change (feedback along the way): telling the pro how it's going while there's still time to act on it, from booking
 * to sign-off. It's between the two of you: it isn't part of their score, and the review at the end reminds you of it. And
 * asking for extra work: the pro gives a price, and it's a change for you to approve like any other.
 */
type Pad = 'medium' | 'large';

const PICKS: Record<ProFeedback['how'], string[]> = {
  Great: ['On Time', 'Friendly', 'Kept Me Informed', 'Careful With My Home', 'Quality Work', 'Quick'],
  Okay: ['A Bit Late', 'Could Say More', 'Work Is Fine', 'A Little Messy', 'Slower Than Expected'],
  'Not Great': ['Late', 'Hard to Reach', 'Left a Mess', 'Work Isn’t Right', 'Not What We Agreed', 'Rude'],
};
export const FEEDBACK_TONE: Record<ProFeedback['how'], StatusTone> = { Great: 'success', Okay: 'info', 'Not Great': 'warning' };

/** `was`: changing one you gave. `onProblem`: Something's Wrong, with what you wrote */
export function ProFeedbackDialog({ p, was, onProblem, onDone, onCancel }: { p: Project; was?: ProFeedback; onProblem?: (note: string) => void; onDone: (message: string) => void; onCancel: () => void }) {
  const pro = p.pro!.name;
  const save = (v: Record<string, string>) => {
    const f: ProFeedback = { id: was?.id ?? `fb-${Date.now()}`, how: v.how as ProFeedback['how'], picks: v.picks ? v.picks.split('|') : [], note: v.note || undefined, files: readAttachments(v.files) };
    record(p, { by: 'you', title: `${was ? 'Changed your feedback' : 'Gave feedback'}: ${f.how}`, detail: f.picks.join(', ') || undefined, words: f.note }, (s) => ({ ...s, proFeedback: was ? s.proFeedback?.map((x) => (x.id === was.id ? f : x)) : [...(s.proFeedback ?? []), f] }));
  };
  return (
    <FormDialog
      title={was ? 'Edit Your Feedback' : `How’s It Going With ${pro}?`}
      description="Only they see it, on this job. It isn’t a review and doesn’t change their score."
      width="wide"
      fields={[
        {
          key: 'how',
          label: 'How it’s going',
          missingText: 'Pick one.',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error, set) => (
              <div className="hc-feedback">
                <p className="hc-medium-semibold">
                  So Far It’s
                  <RequiredMark />
                </p>
                <ChipGroup role="radiogroup" aria-label="So far it’s">
                  {(Object.keys(PICKS) as ProFeedback['how'][]).map((h) => (
                    <Chip key={h} role="radio" aria-checked={value === h} selected={value === h} onClick={() => (onChange(h), value !== h && set?.('picks', ''))}>
                      {h}
                    </Chip>
                  ))}
                </ChipGroup>
                {error && (
                  <p className="hc-small hc-qa-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
            ),
          },
        },
        {
          key: 'picks',
          label: 'What stood out',
          optional: true,
          showIf: (v) => !!v.how,
          field: {
            kind: 'custom',
            render: (value, onChange, v) => {
              const on = value ? value.split('|') : [];
              return (
                <div className="hc-feedback">
                  <p className="hc-medium-semibold">{v.how === 'Great' ? 'What’s Going Well?' : 'What Could Be Better?'}</p>
                  <ChipGroup role="group" aria-label="What stood out">
                    {PICKS[v.how as ProFeedback['how']].map((x) => (
                      <Chip key={x} size="small" selected={on.includes(x)} onClick={() => onChange((on.includes(x) ? on.filter((y) => y !== x) : [...on, x]).join('|'))}>
                        {x}
                      </Chip>
                    ))}
                  </ChipGroup>
                </div>
              );
            },
          },
        },
        ...(onProblem
          ? [
              {
                key: 'problem',
                label: 'Something’s wrong',
                optional: true,
                showIf: (v: Record<string, string>) => v.how === 'Not Great',
                field: {
                  kind: 'custom' as const,
                  render: (_x: string, _c: (v: string) => void, v: Record<string, string>) => (
                    <div className="hc-pa-note">
                      <Icon name="warning" size={20} />
                      <div className="hc-given-problem">
                        <p className="hc-small">Freeze the payment and ask them to fix it?</p>
                        <div>
                          <Button variant="secondary" size="small" onClick={() => onProblem(v.note ?? '')}>
                            Something’s Wrong
                          </Button>
                        </div>
                      </div>
                    </div>
                  ),
                },
              },
            ]
          : []),
        { key: 'note', label: 'Note', optional: true, field: { kind: 'custom', render: (value, onChange) => <Input className="hc-feedback-note hc-given-words" label="Anything to Add?" type="multiline" rows={2} placeholder="e.g. Thanks for covering the floor" value={value} onValueChange={onChange} /> } },
        { key: 'files', label: 'Photos', optional: true, field: { kind: 'custom', render: (value, onChange) => <AttachmentsEditor label={null} value={readAttachments(value)} onChange={(list) => onChange(attachmentsValue(list))} /> } },
      ]}
      values={{ how: was?.how ?? '', picks: was?.picks.join('|') ?? '', note: was?.note ?? '', files: was?.files?.length ? attachmentsValue(was.files) : '' }}
      submitLabel={was ? 'Save' : 'Send Feedback'}
      onSave={(v) => (save(v), onDone(`${pro} can see your feedback now.`))}
      onCancel={onCancel}
    />
  );
}

/** What you told them so far, each with its Edit and Remove until you sign off */
export function FeedbackSoFar({ p, onEdit }: { p: Project; onEdit?: (f: ProFeedback) => void }) {
  const list = p.mine.proFeedback ?? [];
  if (!list.length) return null;
  return (
    <div className="hc-given-note">
      <p className="hc-medium-semibold">Your Feedback So Far</p>
      <ul className="hc-given">
        {[...list].reverse().map((f) => (
          <li key={f.id}>
            <FeedbackText f={f} you />
            {onEdit && <Tools name={`${f.how} feedback`} onEdit={() => onEdit(f)} onRemove={() => record(p, { by: 'you', title: `Took back your feedback: ${f.how}` }, (s) => ({ ...s, proFeedback: s.proFeedback?.filter((x) => x.id !== f.id) }))} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
export function FeedbackText({ f, you }: { f: ProFeedback; /** The homeowner is reading */ you?: boolean }) {
  return (
    <div className="hc-given__text">
      <p className="hc-medium">
        <StatusPill label={f.how} tone={FEEDBACK_TONE[f.how]} /> {f.picks.join(', ')}
      </p>
      {f.note && <p className="hc-medium">“{f.note}”</p>}
      {!!f.files?.length && <p className="hc-small hc-muted">{plural(f.files.length, 'file')} added</p>}
      {f.reply && (
        <p className="hc-small hc-muted">
          {you ? 'They said' : 'You said'}: “{f.reply}”
        </p>
      )}
    </div>
  );
}

/* ---------------- Extra work you ask for ---------------- */

export function ExtraWorkDialog({ p, was, onDone, onCancel }: { p: Project; was?: ExtraAsk; onDone: (message: string) => void; onCancel: () => void }) {
  const pro = p.pro!.name;
  const taken = (v: string) => [...p.scope.map((s) => s.text), ...p.changeOrders.map((c) => c.label), ...(p.mine.asks ?? []).filter((a) => a.id !== was?.id).map((a) => a.text)].some((x) => x.trim().toLowerCase() === v.trim().toLowerCase());
  return (
    <FormDialog
      title={was ? 'Edit Your Request' : 'Ask for Extra Work'}
      description={`${pro} gives you a price first. Nothing is added until you approve it.`}
      fields={[
        { key: 'text', label: 'What you’d like done', missingText: 'Say what you’d like done.', validate: (v) => (taken(v) ? 'That’s already on this project.' : undefined), field: { kind: 'text', placeholder: 'e.g. Fix the slow bathroom drain too' } },
        { key: 'note', label: 'Note', optional: true, field: { kind: 'custom', render: (value, onChange) => <Input className="hc-feedback-note" label="Anything They Should Know?" type="multiline" rows={2} placeholder="e.g. It’s the upstairs bathroom" value={value} onValueChange={onChange} /> } },
        { key: 'files', label: 'Photos', optional: true, field: { kind: 'custom', render: (value, onChange) => <AttachmentsEditor label={null} value={readAttachments(value)} onChange={(list) => onChange(attachmentsValue(list))} /> } },
      ]}
      values={{ text: was?.text ?? '', note: was?.note ?? '', files: was?.files?.length ? attachmentsValue(was.files) : '' }}
      submitLabel={was ? 'Save' : 'Ask for a Price'}
      onSave={(v) => {
        const a: ExtraAsk = { id: was?.id ?? `ask-${Date.now()}`, text: v.text, note: v.note || undefined, files: readAttachments(v.files), state: 'asked' };
        tellVendors(p, [`${was ? 'Changed the extra work' : 'Could you also do this'}: ${v.text.replace(/([^.!?])$/, '$1.')}`, v.note, 'What would it cost?'].filter(Boolean));
        record(p, { by: 'you', title: `${was ? 'Changed extra work you asked for' : 'Asked for extra work'}: ${v.text}`, words: v.note || undefined }, (s) => ({ ...s, asks: was ? s.asks?.map((x) => (x.id === was.id ? a : x)) : [...(s.asks ?? []), a] }));
        if (!was) proAnswers(p, () => priceAsk(p, a, samplePrice(p), 'We can do it on the same visit.'));
        onDone(`Asked ${pro} for a price. You approve it before anything is added.`);
      }}
      onCancel={onCancel}
    />
  );
}

/** Work: what you asked for that has no price yet, or they can't do. One with a price is a change to approve */
export function ExtraAsksCard({ p, padding }: { p: Project; padding: Pad }) {
  const [editing, setEditing] = useState<string | null>(null);
  const list = (p.mine.asks ?? []).filter((a) => a.state !== 'priced');
  const was = list.find((a) => a.id === editing);
  if (!list.length) return null;
  const over = p.phase > 3;
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pay-asks">
      <h2 id="hc-pay-asks" className="hc-large-bold">
        Extra Work You Asked For
      </h2>
      <ul className="hc-given">
        {list.map((a) => (
          <li key={a.id}>
            <Icon name={a.state === 'passed' ? 'close' : 'clock'} size={20} />
            <div className="hc-given__text">
              <p className="hc-medium-semibold">{a.text}</p>
              <p className="hc-small hc-muted">{a.state === 'passed' ? `They can’t do this one${a.why ? `: “${a.why}”` : '.'}` : over ? 'They finished without giving a price' : `Waiting for ${p.pro?.name}’s price`}</p>
            </div>
            <Tools name={a.text} onEdit={a.state === 'asked' && !over ? () => setEditing(a.id) : undefined} onRemove={() => record(p, { by: 'you', title: `Took back extra work: ${a.text}` }, (s) => ({ ...s, asks: s.asks?.filter((x) => x.id !== a.id) }))} />
          </li>
        ))}
      </ul>
      {was && <ExtraWorkDialog p={p} was={was} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />}
    </Card>
  );
}
