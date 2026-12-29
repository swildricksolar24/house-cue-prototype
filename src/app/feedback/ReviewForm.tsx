import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../components/Icon/Icon';
import { Input, RequiredMark } from '../../components/Input/Input';
import { FormDialog } from '../shells/EditDialog';
import { AttachmentsEditor } from '../screens/homeowner/_task-attachments';
import { ChoiceChips, MultiChips } from '../screens/homeowner/_task-fields';
import { emptyDraft, questionsFor, SECTIONS, type Answers, type Draft, type JobFacts, type Question } from './feedback';
import './feedback.css';

/*
 * Review change (richer reviews): the review form, the same wherever a job is closed out or a pro is reviewed: a
 * project's page after Sign Off (_project-page.tsx), Rate your vendor (C21), a landlord's sign-off (C20) and Edit in My
 * Reviews. Stars first (the only one required), then questions answered with a tap on the work, the price and how
 * quickly the pro responded, then their own words, a private note and photos.
 */

export function QuestionChips({ q, value, onChange }: { q: Question; value: string; onChange: (v: string) => void }) {
  return q.many ? <MultiChips label={q.ask} options={q.options} value={value} onChange={onChange} /> : <ChoiceChips label={q.ask} options={q.options} value={value} onChange={onChange} other={false} />;
}

const answeredCount = (answers: Answers, facts: JobFacts) => questionsFor(facts).filter((q) => answers[q.key]).length;
const STAR_WORDS = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent'];

export function ReviewForm({ value, onChange, facts, error, onlyYou }: { /** A private rating: nobody else sees it (a vendor not on HouseCue) */ onlyYou?: boolean; value: Draft; onChange: (v: Draft) => void; facts: JobFacts; /** Send was tried without stars */ error?: boolean }) {
  const set = (change: Partial<Draft>) => onChange({ ...value, ...change });
  const list = questionsFor(facts);
  return (
    <div className="hc-review">
      <div className="hc-review__top">
        <span className="hc-input__label">
          Your Rating
          <RequiredMark />
        </span>
        <div className="hc-review__stars" role="radiogroup" aria-label="Rating" aria-required="true" aria-describedby={error ? 'hc-review-error' : undefined}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={value.stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className="hc-review__star" onClick={() => set({ stars: n })}>
              <Icon name={n <= value.stars ? 'star' : 'rating-hollow'} size={36} />
            </button>
          ))}
          {value.stars > 0 && <span className="hc-medium-semibold">{STAR_WORDS[value.stars]}</span>}
        </div>
        {error && !value.stars ? (
          <p id="hc-review-error" className="hc-small hc-review__error" role="alert">
            Pick a star rating to send your review.
          </p>
        ) : (
          <p className="hc-small hc-muted">{onlyYou ? 'Only the stars are required. Only you see this, so you remember next time.' : 'Only the stars are required. The rest takes about a minute and helps good pros stand out.'}</p>
        )}
      </div>
      {SECTIONS.map((s) => (
        <section key={s.id} className="hc-review__section" aria-labelledby={`hc-review-${s.id}`}>
          <h3 id={`hc-review-${s.id}`} className="hc-large-bold">
            {s.title}
          </h3>
          {list
            .filter((q) => q.section === s.id)
            .map((q) => (
              <QuestionChips key={q.key} q={q} value={value.answers[q.key] ?? ''} onChange={(v) => set({ answers: { ...value.answers, [q.key]: v } })} />
            ))}
          {s.id === 'again' && (
            <>
              <Input type="multiline" label={onlyYou ? 'Your Notes' : 'Your review'} helper={onlyYou ? 'Only you see this' : 'Public, with your first name and the month'} placeholder="e.g. Fast and tidy. Explained what failed and showed me the old part." value={value.text} onValueChange={(text) => set({ text })} />
              {!onlyYou && <Input type="multiline" label="Anything they could do better?" helper="Private: only the pro and HouseCue see this" placeholder="e.g. A text when running late" value={value.privateNote} onValueChange={(privateNote) => set({ privateNote })} />}
              <AttachmentsEditor label="Photos of the work" value={value.photos} onChange={(photos) => set({ photos })} />
            </>
          )}
        </section>
      ))}
      <p className="hc-small hc-muted">{onlyYou ? 'None of this is public, and it doesn’t count toward a HouseCue score.' : 'Your stars and review are public. Your other answers only show on the pro’s profile as totals, added to everyone else’s.'}</p>
    </div>
  );
}

/** How far along the form is, e.g. "4 of 11 answered" */
export const answeredText = (d: Draft, facts: JobFacts) => `${answeredCount(d.answers, facts)} of ${questionsFor(facts).length} answered`;

/** The form in a pop-up. Not Now closes it without a review. */
export function ReviewDialog({ title, description, reminder, initial, facts, onlyYou, submitLabel = onlyYou ? 'Save Rating' : 'Send Review', cancelLabel = 'Not Now', onSave, onCancel }: { onlyYou?: boolean; title: string; description?: string; /** Before the form: what you told them along the way */ reminder?: ReactNode; initial?: Draft; facts: JobFacts; submitLabel?: string; cancelLabel?: string; onSave: (d: Draft) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Draft>(initial ?? emptyDraft);
  const [error, setError] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  return (
    <FormDialog
      title={title}
      description={description}
      width="wide"
      fields={[]}
      values={{}}
      submitLabel={submitLabel}
      cancelLabel={cancelLabel}
      summary={() => <span className="hc-small">{answeredText(draft, facts)}</span>}
      beforeSave={() => {
        if (draft.stars) return true;
        setError(true);
        top.current?.querySelector('.hc-review__top')?.scrollIntoView({ block: 'center' });
        top.current?.querySelector<HTMLElement>('.hc-review__star')?.focus({ preventScroll: true });
        return false;
      }}
      onSave={() => onSave({ ...draft, text: draft.text.trim(), privateNote: draft.privateNote.trim() })}
      onCancel={onCancel}
    >
      {reminder}
      <div ref={top}>
        <ReviewForm value={draft} onChange={setDraft} facts={facts} error={error} onlyYou={onlyYou} />
      </div>
    </FormDialog>
  );
}
