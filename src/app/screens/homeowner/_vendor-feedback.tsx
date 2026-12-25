import { Banner } from '../../../components/Banner/Banner';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { ensureQuoteConvo, tellAboutQuote } from '../../messages/store';
import { FormDialog } from '../../shells/EditDialog';
import { feedbackText, REASONS, type VendorFeedback } from '../../standing/feedback';
import '../../standing/standing.css';
import { projectMoney as money, setProjectState, type Project, type ProjectQuote } from './_project-data';
import { partyFor } from './_project-parts';
import { withLog } from './_project-state';

/**
 * Review change (turning a vendor down): Decline on a quote asks which: tell them they're behind and leave the quote open
 * so they can improve it, or decline it. Both need a reason, which the vendor sees, so they know what went wrong.
 */
const readReasons = (v: string): string[] => (v ? v.split('|') : []);

export function FeedbackDialog({ p, q, onDone, onCancel }: { p: Project; q: ProjectQuote; onDone: (message: string) => void; onCancel: () => void }) {
  const before = p.mine.feedback?.[q.pro];
  return (
    <FormDialog
      title={`Tell ${q.pro} Where They Stand`}
      description={`Their quote is ${money(q.price!)}. They see what you pick here, not the other quotes.`}
      fields={[
        {
          key: 'kind',
          label: 'What to Tell Them',
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <div className="hc-feedback" role="radiogroup" aria-label="What to tell them">
                <OptionCard title="Decline Their Quote" description="They’re out. You can undo it until you choose someone." selected={value === 'declined'} onClick={() => onChange('declined')} />
                <OptionCard title="Give Them a Chance to Improve It" description="They’re behind, but the quote stays open and they can change it." selected={value === 'behind'} onClick={() => onChange('behind')} />
              </div>
            ),
          },
        },
        {
          key: 'reasons',
          label: 'Why',
          missingText: 'Pick at least one reason. It helps them do better.',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error) => {
              const on = readReasons(value);
              return (
                <div className="hc-feedback">
                  <p className="hc-medium-semibold">
                    Why? Pick any that fit.
                    <RequiredMark />
                  </p>
                  <ChipGroup role="group" aria-label="Why">
                    {REASONS.map((r) => (
                      <Chip key={r.label} size="small" selected={on.includes(r.label)} onClick={() => onChange((on.includes(r.label) ? on.filter((x) => x !== r.label) : [...on, r.label]).join('|'))}>
                        {r.label}
                      </Chip>
                    ))}
                  </ChipGroup>
                  {error && (
                    <p className="hc-small hc-qa-error" role="alert">
                      {error}
                    </p>
                  )}
                </div>
              );
            },
          },
        },
        {
          key: 'note',
          label: 'Note',
          optional: true,
          field: {
            kind: 'custom',
            render: (value, onChange, v) => {
              const text = feedbackText({ reasons: readReasons(v.reasons ?? ''), note: value });
              return (
                <div className="hc-feedback">
                  <Input label="Anything Else (Optional)" type="multiline" rows={2} placeholder="What would have made the difference?" value={value} onValueChange={onChange} />
                  {text && (
                    <div className="hc-feedback__preview" aria-live="polite">
                      <p className="hc-small hc-muted">What they’ll see</p>
                      <p className="hc-medium">{text}</p>
                    </div>
                  )}
                </div>
              );
            },
          },
        },
      ]}
      values={{ kind: 'declined', reasons: before?.reasons.join('|') ?? '', note: before?.note ?? '' }}
      submitLabel="Send to Vendor"
      onSave={(v) => onDone(giveFeedback(p, q, { kind: v.kind === 'behind' ? 'behind' : 'declined', reasons: readReasons(v.reasons), note: v.note || undefined }))}
      onCancel={onCancel}
    />
  );
}

const convoWith = (p: Project, q: ProjectQuote) => ensureQuoteConvo(partyFor(q.pro, q.trade), p.quoteRef!, p.title, []).convoId;

/** Tells the vendor, keeps it with the request, and returns what to say */
function giveFeedback(p: Project, q: ProjectQuote, f: VendorFeedback): string {
  const why = feedbackText(f);
  const out = f.kind === 'declined';
  tellAboutQuote(convoWith(p, q), f.kind, why);
  setProjectState(p.id, (s) =>
    withLog(
      { ...s, feedback: { ...s.feedback, [q.pro]: f }, ...(out ? { declinedQuotes: [...(s.declinedQuotes ?? []).filter((n) => n !== q.pro), q.pro] } : {}) },
      out ? `You declined ${q.pro}’s quote` : `You told ${q.pro} their quote is behind`,
      `${money(q.price!)} · ${why}`,
    ),
  );
  return out ? `Declined ${q.pro}’s quote and told them why.` : `Told ${q.pro} their quote is behind, and why. It’s still open.`;
}
export function undoDeclined(p: Project, q: ProjectQuote): string {
  tellAboutQuote(convoWith(p, q), 'undo');
  setProjectState(p.id, (s) => {
    const { [q.pro]: _, ...feedback } = s.feedback ?? {};
    return withLog({ ...s, feedback, declinedQuotes: (s.declinedQuotes ?? []).filter((n) => n !== q.pro) }, `You took back declining ${q.pro}’s quote`);
  });
  return `${q.pro}’s quote is open again. They’ve been told.`;
}

/** On their quote (Review Quote): what you told them */
export function ToldThem({ p, q }: { p: Project; q: ProjectQuote }) {
  const f = p.mine.feedback?.[q.pro];
  if (!f) return null;
  return (
    <Banner tone="info" title={f.kind === 'declined' ? 'You declined this quote' : 'You told them it’s behind'}>
      “{feedbackText(f)}”{f.kind === 'behind' ? ' They can still change it.' : ''}
    </Banner>
  );
}
