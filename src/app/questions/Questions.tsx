import { useId, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Checkbox } from '../../components/Checkbox/Checkbox';
import { Chip, ChipGroup } from '../../components/Chip/Chip';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { Input } from '../../components/Input/Input';
import { StatusPill } from '../../components/StatusPill/StatusPill';
import { listJoin } from '../format';
import { answeredText, answerText, answerTo, fromQuote, isYesNo, QUESTIONS_TODAY, questionsOn, sendAnswers, useQuestionsChanged, type Answer, type AnswerKind, type QuoteFacts } from './store';
import type { AgentQuestion } from './agent';
import './questions.css';

/**
 * Review change (Your Questions, store.ts): the parts both sides use: an answer as it reads, the control that answers one
 * (Yes, No or Costs Extra with an amount, and a note; or words), the list the vendor fills in, and the list the homeowner
 * picks from.
 */

const ICON: Record<AnswerKind, IconName | null> = { yes: 'check', no: 'close-small', extra: 'dollar-sign', note: null };

/** An answer: what it is, anything added to it, and where it came from when it isn't the vendor's own words */
export function AnswerView({ a, side = 'customer', dated }: { a: Answer; side?: 'customer' | 'pro'; /** Say who answered and when */ dated?: boolean }) {
  const icon = ICON[a.kind];
  const source = a.from === 'quote' ? (side === 'pro' ? 'From your quote' : 'From their quote') : a.from === 'vendor' && dated ? `${side === 'pro' ? 'You answered' : 'Answered'} ${a.on}` : null;
  return (
    <span className="hc-qa-answer">
      <span className={`hc-qa-answer__main hc-qa-answer--${a.kind}`}>
        {icon && <Icon name={icon} size={16} />}
        <span>{answerText(a)}</span>
      </span>
      {a.kind !== 'note' && a.note && <span className="hc-small">{a.note}</span>}
      {source && <span className="hc-small hc-muted">{source}</span>}
      {a.from === 'you' && <StatusPill label={side === 'pro' ? 'Added by the customer' : 'Added by you'} tone="warning" />}
    </span>
  );
}

/* ---------------- Answering ---------------- */

export type Draft = { kind?: AnswerKind; amount: string; note: string };
export const NO_DRAFT: Draft = { amount: '', note: '' };
/** The answer, once there's enough of one */
export function readDraft(text: string, d: Draft | undefined): Answer | undefined {
  if (!d) return undefined;
  const note = d.note.trim() || undefined;
  if (!isYesNo(text)) return note ? { kind: 'note', note, from: 'vendor', on: QUESTIONS_TODAY } : undefined;
  if (!d.kind) return undefined;
  const amount = Number(d.amount.replace(/[^0-9.]/g, '')) || undefined;
  return { kind: d.kind, ...(d.kind === 'extra' && amount ? { amount } : {}), note, from: 'vendor', on: QUESTIONS_TODAY };
}
const draftOf = (a: Answer): Draft => ({ kind: a.kind, amount: a.amount ? String(a.amount) : '', note: a.note ?? '' });

const KINDS: [AnswerKind, string][] = [
  ['yes', 'Yes'],
  ['no', 'No'],
  ['extra', 'Costs Extra'],
];
/** What could be added to the price; not a promise or a paper ("Will you get my OK first?") */
const canCostExtra = (text: string) => !/my ok|safe to|certificate|valid|hold the payment|only the company|keeps happening|finished by|full price/i.test(text);
export function AnswerField({ text, value, onChange, label, error }: { text: string; value: Draft; onChange: (d: Draft) => void; /** Names the group, when the question isn't its heading */ label?: string; error?: string }) {
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch });
  if (!isYesNo(text)) return <Input label={label ?? `Answer: ${text}`} hideLabel type="multiline" rows={2} placeholder="Type the answer" value={value.note} error={error} onValueChange={(note) => set({ note })} />;
  return (
    <div className="hc-qa-field">
      <ChipGroup role="group" aria-label={label ?? text}>
        {KINDS.filter(([k]) => k !== 'extra' || value.kind === 'extra' || canCostExtra(text)).map(([k, name]) => (
          <Chip key={k} size="small" selected={value.kind === k} onClick={() => set({ kind: value.kind === k ? undefined : k })}>
            {name}
          </Chip>
        ))}
      </ChipGroup>
      {error && (
        <p className="hc-small hc-qa-error" role="alert">
          {error}
        </p>
      )}
      {value.kind && (
        <div className="hc-qa-field__more">
          {value.kind === 'extra' && <Input label="How Much" type="number" placeholder="$45" value={value.amount} onValueChange={(amount) => set({ amount })} />}
          <Input label="Note" placeholder="Anything to add" value={value.note} onValueChange={(note) => set({ note })} />
        </div>
      )}
    </div>
  );
}

/**
 * The vendor's side: each question with a way to answer it, or the answer given (Change opens it again). One the customer
 * wrote down is confirmed or changed. What the quote being written already says is filled in. The caller sends them.
 */
export function useVendorAnswers(ref: string | undefined, vendor: string, ids?: string[], facts?: QuoteFacts) {
  useQuestionsChanged();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const list = questionsOn(ref).filter((q) => !ids || ids.includes(q.id));
  /** Their answer; one filled in from the quote is out of date once the quote says something else */
  const given = (id: string, text: string) => {
    const a = answerTo(ref, id, vendor);
    const now = facts && a?.from === 'quote' ? fromQuote(text, facts) : undefined;
    return a && now && answeredText(now) !== answeredText(a) ? undefined : a;
  };
  const filled = (id: string, text: string) => readDraft(text, drafts[id]) ?? (facts && !drafts[id] && !given(id, text) ? fromQuote(text, facts) : undefined);
  const ready = Object.fromEntries(list.flatMap((q) => (filled(q.id, q.text) ? [[q.id, filled(q.id, q.text)!]] : [])));
  return {
    ref,
    vendor,
    list,
    drafts,
    facts,
    given,
    ready,
    /** Not answered or filled in yet */
    left: list.filter((q) => !given(q.id, q.text) && !ready[q.id]).length,
    setDraft: (id: string, d: Draft | undefined) =>
      setDrafts((all) => {
        const next = { ...all };
        if (d) next[id] = d;
        else delete next[id];
        return next;
      }),
    send: () => {
      if (ref) sendAnswers(ref, vendor, ready);
      setDrafts({});
    },
  };
}
export function VendorQuestions({ form, disabled, sendLabel = 'Send Answers', hideSend }: { form: ReturnType<typeof useVendorAnswers>; disabled?: boolean; sendLabel?: string; /** They go with the quote */ hideSend?: boolean }) {
  const { ref, vendor, list, drafts, facts, given: answered, ready, setDraft, send } = form;
  if (!list.length) return <p className="hc-small hc-muted">These questions were taken back.</p>;
  const canSend = Object.keys(ready).length > 0;
  return (
    <div className="hc-qa-form">
      <ol className="hc-qa-list">
        {list.map((q) => {
          const given = answered(q.id, q.text);
          const draft = drafts[q.id];
          const auto = !given && !draft && facts ? fromQuote(q.text, facts) : undefined;
          const shown = !draft ? (given ?? auto) : undefined;
          return (
            <li key={q.id}>
              <p className="hc-medium-semibold">{q.text}</p>
              {shown ? (
                <div className="hc-qa-given">
                  <AnswerView a={shown} side="pro" dated />
                  {!disabled && (
                    <span className="hc-qa-links">
                      {given?.from === 'you' && ref && (
                        <Button size="small" onClick={() => sendAnswers(ref, vendor, { [q.id]: given })}>
                          That’s Right
                        </Button>
                      )}
                      <Button variant="tertiary" size="small" aria-label={`Change the answer: ${q.text}`} onClick={() => setDraft(q.id, draftOf(shown))}>
                        Change
                      </Button>
                    </span>
                  )}
                </div>
              ) : disabled ? (
                <p className="hc-small hc-muted">Not answered</p>
              ) : (
                <>
                  <AnswerField text={q.text} value={draft ?? NO_DRAFT} onChange={(d) => setDraft(q.id, d)} />
                  {given && (
                    <Button variant="tertiary" size="small" className="hc-qa-cancel" onClick={() => setDraft(q.id, undefined)}>
                      Keep My Answer
                    </Button>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {!hideSend && !disabled && (form.left > 0 || canSend) && (
        <Button size="small" className="hc-qa-send" disabled={!canSend} onClick={send}>
          {sendLabel}
        </Button>
      )}
    </div>
  );
}

/** The questions in a conversation, live: the vendor answers right there, the homeowner sees what's been answered */
export function MessageQuestions({ quote, ids, vendor, viewer, active }: { quote: string; ids: string[]; vendor: string; viewer: string; active: boolean }) {
  const form = useVendorAnswers(quote, vendor, ids);
  if (viewer === vendor)
    return (
      <div className="hc-qa-card">
        <VendorQuestions form={form} disabled={!active} />
      </div>
    );
  return (
    <div className="hc-qa-card">
      {form.list.length ? (
        <ol className="hc-qa-list">
          {form.list.map((q) => {
            const a = answerTo(quote, q.id, vendor);
            return (
              <li key={q.id}>
                <p className="hc-medium-semibold">{q.text}</p>
                {a ? <AnswerView a={a} dated /> : <span className="hc-small hc-muted">{active ? 'Waiting for their answer' : 'Not answered'}</span>}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="hc-small hc-muted">You took these back.</p>
      )}
    </div>
  );
}

/* ---------------- Picking what to ask ---------------- */

export type Picks = { list: string[]; /** Typed, not added yet: it still counts */ draft: string };
export const NO_PICKS: Picks = { list: [], draft: '' };
export const readPicks = (v?: string): Picks => {
  try {
    return v ? { ...NO_PICKS, ...(JSON.parse(v) as Partial<Picks>) } : NO_PICKS;
  } catch {
    return NO_PICKS;
  }
};
export const picked = (p: Picks): string[] => [...p.list, ...(p.draft.trim() ? [p.draft.trim()] : [])];

/**
 * Your agent's questions (agent.ts), each with why it's worth asking, a few at a time: Generate More Questions brings the next
 * ones (`limit`: the page has that button and says how many show). Yours go in with them (`own`: the field to type one).
 */
export function QuestionPicker({ ideas, value, onChange, first = 5, limit, own: typing = true, names = {} }: { limit?: number; ideas: AgentQuestion[]; value: Picks; onChange: (p: Picks) => void; /** How many show at first */ first?: number; own?: boolean; /** Vendors by their Messages id, for the ones only some get */ names?: Record<string, string> }) {
  const id = useId();
  const [more, setMore] = useState(first);
  const shown = limit ?? more;
  const toggle = (t: string) => onChange({ ...value, list: value.list.includes(t) ? value.list.filter((x) => x !== t) : [...value.list, t] });
  const add = () => {
    const t = value.draft.trim();
    if (t) onChange({ list: value.list.includes(t) ? value.list : [...value.list, t], draft: '' });
  };
  const texts = ideas.map((x) => x.text);
  const own = value.list.filter((t) => !texts.includes(t));
  // One that's ticked stays in view when the list changes
  const list = ideas.filter((x, i) => i < shown || value.list.includes(x.text));
  const left = ideas.length - list.length;
  // Who gets it, unless the reason names them
  const forWhom = (x: AgentQuestion) => {
    const who = x.to?.map((v) => names[v]).filter(Boolean) ?? [];
    return who.length && who.length < Object.keys(names).length && !who.every((n) => x.why.includes(n)) ? ` Only for ${listJoin(who)}.`.replace('..', '.') : '';
  };
  return (
    <div className="hc-qa-picker" role="group" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`} className="hc-visually-hidden">
        Questions to ask
      </span>
      {list.map((x) => (
        <Checkbox
          key={x.text}
          checked={value.list.includes(x.text)}
          onChange={() => toggle(x.text)}
          label={
            <span className="hc-qa-idea">
              <span className="hc-qa-idea__text">
                <span>{x.text}</span>
                {x.recommended && <StatusPill label="Recommended" tone="info" />}
              </span>
              <span className="hc-small hc-muted">
                {x.why}
                {forWhom(x)}
              </span>
            </span>
          }
        />
      ))}
      {own.map((t) => (
        <Checkbox key={t} label={t} checked onChange={() => toggle(t)} />
      ))}
      {left > 0 && limit === undefined ? (
        <Button variant="tertiary" size="small" leadingIcon="agent" className="hc-qa-more" onClick={() => setMore(list.length + 4)}>
          Generate More Questions
        </Button>
      ) : (
        left === 0 && ideas.length > first && <p className="hc-small hc-muted hc-qa-end">That’s everything your agent would ask for now. It adds more as quotes and answers come in.</p>
      )}
      {typing && <div className="hc-qa-own">
        <Input
          label="Your Own Question"
          placeholder="e.g. Can you come on a Saturday?"
          value={value.draft}
          onValueChange={(draft) => onChange({ ...value, draft })}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            add();
          }}
        />
        <Button variant="secondary" disabled={!value.draft.trim()} onClick={add}>
          Add
        </Button>
      </div>}
    </div>
  );
}
