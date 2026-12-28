import { useId, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { PRO } from '../../messages/store';
import { isNewUser } from '../../prototype/newUser';
import { agentQuestions, type AgentQuestion } from '../../questions/agent';
import { factWords } from '../../questions/homeowner';
import { listJoin, plural } from '../../format';
import { AnswerField, AnswerView, NO_DRAFT, NO_PICKS, picked, QuestionPicker, readDraft, type Draft, type Picks } from '../../questions/Questions';
import { addAnswerYourself, answerTo, askVendors, canTakeBack, fromQuote, isFor, isNudged, isYesNo, questionsOn, sampleAnswers, takeBack, vendorId, type Answer, type AskedVendor, type Question } from '../../questions/store';
import { FormDialog } from '../../shells/EditDialog';
import { homeItemsFor } from './_items';
import { setProjectState, type Project, type ProjectQuote } from './_project-data';
import { partyFor } from './_project-parts';
import { withLog } from './_project-state';
import type { QuoteActions } from './_pro-flyout';

/**
 * Review change (Your Questions, questions/store.ts): the homeowner's side on a quote: pick what to ask and send it to every
 * vendor at once (Details and Agent's Advice), or to one or all from Ask a Question, which asks who comes up with them: your
 * agent (questions/agent.ts) or you. Each vendor's answer has what to do when it hasn't come (Nudge, or add what they told
 * you), and the answers of the vendor you chose go on the project.
 */

/** What its questions are kept under: its quote, or the project itself when it never had one */
export const askRef = (p: Project) => p.quoteRef ?? p.ref;
/** A vendor's answer on this request: theirs, or what their quote says */
export const answerOn = (p: Project, q: ProjectQuote, x: Question): Answer | undefined => answerTo(askRef(p), x.id, vendorId(q.pro)) ?? (q.price ? fromQuote(x.text, q) : undefined);
/** The ones a vendor hasn't answered */
export const unanswered = (p: Project, q: ProjectQuote) => questionsOn(p.quoteRef).filter((x) => isFor(x, vendorId(q.pro)) && !answerOn(p, q, x));

/** Everyone still in it: asked, or quoted and not declined */
const inIt = (p: Project) => (p.phase < 1 ? [] : p.quotes.filter((q) => q.status === 'in' || q.status === 'waiting'));

/** Who's on it, by their id in Messages */
const namesOn = (p: Project) => Object.fromEntries(p.quotes.map((q) => [vendorId(q.pro), q.pro]));

/** The appliance or system it's about, when it's one of yours */
export const itemFor = (p: Project) => homeItemsFor(isNewUser('homeowner')).find((i) => p.links.some((l) => l.kind === 'Appliance' && l.title === i.name) || p.room === i.name || p.room.endsWith(`· ${i.name}`) || p.title.toLowerCase().includes(i.name.toLowerCase()));

/** What your agent would ask now, best first. `only`: for one vendor */
export function ideasFor(p: Project, only?: string): AgentQuestion[] {
  const item = itemFor(p);
  const quoted = p.quotes.filter((q) => q.price && (q.status === 'in' || q.status === 'chosen'));
  return agentQuestions({
    title: p.title,
    description: [p.description, factWords(p.facts)].filter(Boolean).join(' '),
    item,
    needBy: p.needBy,
    priorities: p.priorities,
    visitNotes: p.visitNotes,
    vendors: quoted.map((q) => ({ ...q, id: vendorId(q.pro) })),
    asked: questionsOn(askRef(p)).filter((x) => !only || isFor(x, only)),
    answer: (x, vendor) => answerTo(askRef(p), x.id, vendor),
    only,
    hired: !p.isQuote,
  });
}

/** Asks everyone, or one vendor (`only`), and keeps it with what you confirmed. Returns what to say */
export function askQuestions(p: Project, texts: string[], ideas: AgentQuestion[], only?: ProjectQuote): string {
  const who = only ? [only] : inIt(p);
  const vendors: AskedVendor[] = who.map((q) => ({ id: partyFor(q.pro, q.trade), facts: q.price && q.status !== 'waiting' ? q : undefined }));
  const asks = texts.map((text) => {
    const to = ideas.find((x) => x.text === text)?.to;
    return { text, to: only ? [vendorId(only.pro)] : to, theirs: !!to };
  });
  const { added, onQuotes } = askVendors(askRef(p), p.title, asks, vendors, p.isQuote ? undefined : 'about the job');
  if (!added) return 'You’ve asked that already.';
  if (!who.length) return `Added ${plural(added, 'question')}. Vendors get ${added === 1 ? 'it' : 'them'} with your request.`;
  const heard = who.filter((q) => asks.some((x) => !x.to || x.to.includes(vendorId(q.pro))));
  const to = heard.length > 2 ? plural(heard.length, 'vendor') : listJoin(heard.map((q) => q.pro));
  setProjectState(p.id, (s) => withLog(s, `You asked ${to} ${plural(added, 'question')}`, texts.join(' ')));
  return `Asked ${to} ${plural(added, 'question')}.${onQuotes ? ` ${plural(onQuotes, 'answer')} ${onQuotes === 1 ? 'was' : 'were'} already on ${only ? 'their quote' : 'their quotes'}.` : ''}`;
}
/** Prototype: a sample vendor answers in the chat after a moment (not Copperwick, whose side you can open and answer from) */
export function answerSoon(ref: string, vendor: string) {
  if (vendor !== PRO) window.setTimeout(() => sampleAnswers(ref, [vendor]), 2500);
}

/** Ask Before You Choose (Details and Agent's Advice): what's been asked and how many answered, then what your agent would ask next */
export function AskCard({ p, open, padding, onSay, onCompare }: { p: Project; open: boolean; padding: 'medium' | 'large'; onSay: (message: string) => void; /** To the answers, side by side */ onCompare: () => void }) {
  const id = useId();
  const [picks, setPicks] = useState(NO_PICKS);
  // Handled by you: your agent stays out until you ask it
  const [wanted, setWanted] = useState(!p.selfRun);
  const [shown, setShown] = useState(FIRST);
  const asked = questionsOn(p.quoteRef);
  const ideas = ideasFor(p);
  const left = ideas.filter((x, i) => i >= shown && !picks.list.includes(x.text)).length;
  const follow = asked.length ? ideas.filter((x) => x.followUp).length : 0;
  const quoted = p.quotes.filter((q) => q.price && q.status !== 'waiting' && q.status !== 'declined');
  const count = picked(picks).length;
  const out = inIt(p).length > 0;
  return (
    <Card padding={padding} gap={3} aria-labelledby={id}>
      <div className="hc-qa-head">
        <h2 id={id} className="hc-large-bold">
          Ask Before You Choose
        </h2>
        {open && wanted && follow > 0 && <StatusPill label={plural(follow, 'follow-up')} tone="info" />}
        {open && wanted && ideas.length > FIRST && (
          <Button variant="secondary" size="small" leadingIcon="agent" className="hc-qa-generate" disabled={!left} onClick={() => setShown(ideas.length - left + 4)}>
            Generate More Questions
          </Button>
        )}
      </div>
      {asked.length > 0 && (
        <>
          <ul className="hc-qa-asked">
            {asked.map((x) => {
              const to = quoted.filter((q) => isFor(x, vendorId(q.pro)));
              const n = to.filter((q) => answerOn(p, q, x)).length;
              const who = x.to ? `${listJoin(to.map((q) => q.pro))} · ` : '';
              return (
                <li key={x.id}>
                  <div>
                    <p className="hc-medium">{x.text}</p>
                    <p className="hc-small hc-muted">
                      {who}
                      {!to.length ? 'Answers come with the quotes' : n === to.length ? (n === 1 ? 'Answered' : `All ${n} answered`) : to.length === 1 ? 'Waiting' : `${n} of ${to.length} answered`}
                    </p>
                  </div>
                  {open && canTakeBack(p.quoteRef!, x.id) && <Button variant="tertiary" size="small" icon="delete" aria-label={`Take back: ${x.text}`} title="Take it back" onClick={() => takeBack(p.quoteRef!, x.id)} />}
                </li>
              );
            })}
          </ul>
          {quoted.length > 0 && (
            <Button variant="secondary" size="small" className="hc-qa-send" onClick={onCompare}>
              See Their Answers
            </Button>
          )}
        </>
      )}
      {open && (
        <>
          <p className="hc-small hc-muted">
            {!wanted ? 'Type what you want to know.' : asked.length ? 'What your agent would ask next. Tick any, or type your own.' : 'What your agent would ask, from your request and the quotes. Tick any, or type your own.'} {!out ? 'Vendors get them with your request.' : inIt(p).length > 1 ? 'You compare the answers side by side.' : ''}
          </p>
          <QuestionPicker ideas={wanted ? ideas : []} value={picks} onChange={setPicks} first={FIRST} limit={shown} names={namesOn(p)} />
          <div className="hc-proj-row">
            <Button size="small" disabled={!count} onClick={() => (onSay(askQuestions(p, picked(picks), ideas)), setPicks(NO_PICKS))}>
              {!out ? 'Add to Request' : inIt(p).length > 1 ? 'Ask All Vendors' : `Ask ${inIt(p)[0].pro}`}
            </Button>
            {!wanted && (
              <Button size="small" variant="secondary" leadingIcon="agent" onClick={() => setWanted(true)}>
                Get Ideas From My Agent
              </Button>
            )}
          </div>
        </>
      )}
      {!open && !asked.length && <p className="hc-medium hc-muted">You didn’t ask any questions on this one.</p>}
    </Card>
  );
}

/** How many of your agent's questions show at first */
const FIRST = 3;

const words = (t: string) => new Set((t.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !/^(what|does|will|would|your|have|this|that|with|from|when|they|them|include[ds]?|come|long)$/.test(w)));
/** The ones closest to what you typed first */
const nearest = (ideas: AgentQuestion[], typed: string[]) => {
  const mine = words(typed.join(' '));
  const near = (x: AgentQuestion) => [...words(x.text)].filter((w) => mine.has(w)).length;
  return mine.size ? [...ideas].sort((a, b) => near(b) - near(a)) : ideas;
};

/**
 * Ask a Question, to one vendor (`q`, from their quote or their chat, with everyone else a tap away) or to all of them. First,
 * who comes up with the questions: your agent, with its best three ticked and more when you want them, or you, and your
 * agent offers to add a few.
 */
export function AskDialog({ p, q, start, onDone, onCancel }: { p: Project; q?: ProjectQuote; /** Already picked: from a follow-up your agent has */ start?: 'agent'; onDone: (message: string) => void; onCancel: () => void }) {
  const others = inIt(p).filter((x) => x.pro !== q?.pro);
  const [all, setAll] = useState(!q);
  const only = q && !all ? vendorId(q.pro) : undefined;
  const ideas = ideasFor(p, only);
  const best = (list: AgentQuestion[]): Picks => ({ list: list.slice(0, 3).map((x) => x.text), draft: '' });
  const [mode, setMode] = useState<'agent' | 'me' | undefined>(start);
  const [picks, setPicks] = useState<Picks>(start ? best(ideas) : NO_PICKS);
  const [more, setMore] = useState(false);
  const texts = picked(picks);
  const typed = picks.draft.trim();
  const already = typed && q && !all ? fromQuote(typed, q) : undefined;
  const repeat = !!typed && questionsOn(p.quoteRef).some((x) => x.text.toLowerCase() === typed.toLowerCase() && (!only || isFor(x, only)));
  return (
    <FormDialog
      title={q ? 'Ask a Question' : 'Ask All Vendors'}
      description={all ? 'Vendors answer on their quotes, and you compare the answers side by side.' : `${q!.pro} answers here and on their quote, so it’s on the record.`}
      width="wide"
      fields={[
        {
          key: 'ask',
          label: 'Questions',
          missingText: mode ? (mode === 'agent' ? 'Tick a question, or type your own.' : 'Type your question.') : 'Pick who comes up with the questions.',
          field: {
            kind: 'custom',
            render: (_value, onChange, _v, error) => {
              const pick = (x: Picks) => (setPicks(x), onChange(picked(x).length ? 'yes' : ''));
              const go = (m: 'agent' | 'me') => {
                if (m === mode) return;
                setMode(m);
                setMore(false);
                pick(m === 'agent' ? best(ideas) : NO_PICKS);
              };
              const widen = (x: boolean) => {
                setAll(x);
                // What's only for someone else goes
                if (!x) pick({ ...picks, list: picks.list.filter((t) => ideas.find((i) => i.text === t)?.to?.includes(vendorId(q!.pro)) ?? true) });
              };
              return (
                <div className="hc-qa-ask">
                  <span className="hc-input__label">
                    Who Comes Up With Them
                    <RequiredMark />
                  </span>
                  <div className="hc-qa-who" role="radiogroup" aria-label="Who comes up with the questions">
                    <OptionCard icon="agent" title="Let My Agent Come Up With Them" description={ideas.length ? `It has ${ideas.length} from your request${p.quotes.some((x) => x.price) ? (questionsOn(p.quoteRef).length ? ', the quotes and the answers so far' : ' and the quotes') : ' and this kind of work'}.` : 'It has nothing more to ask for now.'} selected={mode === 'agent'} onClick={() => go('agent')} />
                    <OptionCard icon="edit" title="I’ll Write My Own" description="Your agent can add a few more to yours." selected={mode === 'me'} onClick={() => go('me')} />
                  </div>
                  {mode === 'agent' && <QuestionPicker key={String(all)} ideas={ideas} value={picks} onChange={pick} names={only ? {} : namesOn(p)} />}
                  {mode === 'me' && (
                    <>
                      <Input label="Your Question" required={!picks.list.length} type="multiline" rows={2} placeholder="e.g. Can you come on a Saturday?" value={picks.draft} onValueChange={(draft) => pick({ ...picks, draft })} />
                      {(already || repeat) && (
                        <p className="hc-small hc-qa-known">
                          <Icon name="quote" size={16} /> {repeat ? 'You’ve asked this already.' : `Their quote already says: ${already!.kind === 'note' ? already!.note : `${already!.kind === 'yes' ? 'yes' : 'no'}. ${already!.note}`}`}
                        </p>
                      )}
                      {typed && !repeat && (
                        <Button variant="tertiary" size="small" leadingIcon="plus" className="hc-qa-more" onClick={() => pick({ list: [...picks.list.filter((t) => t !== typed), typed], draft: '' })}>
                          Add Another
                        </Button>
                      )}
                      {more ? (
                        <QuestionPicker ideas={nearest(ideas, picks.list.concat(typed || []))} value={picks} onChange={pick} first={4} own={false} names={only ? {} : namesOn(p)} />
                      ) : (
                        <>
                          {picks.list.length > 0 && <QuestionPicker ideas={[]} value={picks} onChange={pick} own={false} />}
                          {ideas.length > 0 && (
                            <div className="hc-qa-offer">
                              <Icon name="agent" size={20} />
                              <p className="hc-medium">Want your agent to add a few more?</p>
                              <Button variant="secondary" size="small" onClick={() => setMore(true)}>
                                Yes, Add a Few
                              </Button>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                  {error && (
                    <p className="hc-small hc-qa-error" role="alert">
                      {error}
                    </p>
                  )}
                  {q && mode && others.length > 0 && p.isQuote && (
                    <div className="hc-qa-field">
                      <span className="hc-medium-semibold">Who Gets It</span>
                      <ChipGroup role="group" aria-label="Who gets it">
                        <Chip size="small" selected={!all} onClick={() => widen(false)}>
                          Only {q.pro}
                        </Chip>
                        <Chip size="small" selected={all} onClick={() => widen(true)}>
                          All {others.length + 1} Vendors
                        </Chip>
                      </ChipGroup>
                    </div>
                  )}
                </div>
              );
            },
          },
        },
      ]}
      values={{ ask: start && ideas.length ? 'yes' : '' }}
      submitLabel={texts.length ? `Ask ${plural(texts.length, 'Question')}` : 'Ask'}
      onSave={() => onDone(askQuestions(p, texts, ideas, all ? undefined : q))}
      onCancel={onCancel}
    />
  );
}

/** What a vendor told you some other way (a call, in person): kept as added by you until they confirm it */
export function AddAnswerDialog({ p, q, question, onDone, onCancel }: { p: Project; q: ProjectQuote; question: Question; onDone: (message: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const read = (v?: string): Answer | undefined => (v ? readDraft(question.text, JSON.parse(v) as Draft) : undefined);
  return (
    <FormDialog
      title="Add Their Answer"
      description={`What ${q.pro} told you, by phone or in person. We’ll ask them to confirm it.`}
      fields={[
        {
          key: 'answer',
          label: question.text,
          missingText: isYesNo(question.text) ? 'Pick what they said.' : 'Type what they said.',
          validate: (v) => (read(v) ? undefined : 'Say what they told you.'),
          field: {
            kind: 'custom',
            render: (_value, onChange, _v, error) => (
              <div className="hc-qa-field">
                <p className="hc-medium-semibold">
                  {question.text}
                  <RequiredMark />
                </p>
                <AnswerField text={question.text} value={draft} error={error} onChange={(d) => (setDraft(d), onChange(readDraft(question.text, d) ? JSON.stringify(d) : ''))} />
              </div>
            ),
          },
        },
      ]}
      values={{ answer: '' }}
      submitLabel="Add Answer"
      onSave={(v) => {
        addAnswerYourself(p.quoteRef!, p.title, partyFor(q.pro, q.trade), question.id, read(v.answer)!);
        onDone(`Added. We asked ${q.pro} to confirm it.`);
      }}
      onCancel={onCancel}
    />
  );
}

/** One vendor's answer to one question, or what to do about it */
export function AnswerCell({ p, q, x, actions, dated }: { p: Project; q: ProjectQuote; x: Question; actions: QuoteActions; dated?: boolean }) {
  const a = answerOn(p, q, x);
  if (a) return <AnswerView a={a} dated={dated} />;
  if (!isFor(x, vendorId(q.pro)))
    return (
      <span className="hc-qa-wait hc-small">
        <span className="hc-muted">Not asked</span>
        {actions.open && q.status === 'in' && !x.theirs && (
          <button type="button" className="hc-qa-add hc-small hc-focus-ring" aria-label={`Ask ${q.pro} too: ${x.text}`} onClick={() => askQuestions(p, [x.text], [], q)}>
            Ask Them Too
          </button>
        )}
      </span>
    );
  if (!actions.open || q.status !== 'in') return <span className="hc-small hc-muted">Not answered</span>;
  return (
    <span className="hc-qa-wait hc-small">
      <span className="hc-muted">Waiting</span>
      <button type="button" className="hc-qa-add hc-small hc-focus-ring" title="They told you by phone or in person? Add it" aria-label={`Add ${q.pro}’s answer: ${x.text}`} onClick={() => actions.onAnswer(q, x)}>
        Add Answer
      </button>
    </span>
  );
}

/** How many a vendor has answered, and one nudge for all the rest */
export function AnswersIn({ p, q, actions }: { p: Project; q: ProjectQuote; actions: QuoteActions }) {
  const all = questionsOn(p.quoteRef).filter((x) => isFor(x, vendorId(q.pro)) || answerOn(p, q, x)).length;
  const left = unanswered(p, q).length;
  const nudged = isNudged(p.quoteRef, vendorId(q.pro));
  return (
    <span className="hc-qa-in">
      <span className="hc-small">{left ? `${all - left} of ${all}` : all ? 'All answered' : 'Not asked'}</span>
      {left > 0 && actions.open && q.status === 'in' && (
        <Button variant="secondary" size="small" disabled={nudged} aria-label={nudged ? `${q.pro} was nudged today` : `Nudge ${q.pro} for answers`} onClick={() => actions.onNudgeAnswers(q)}>
          {nudged ? 'Nudged Today' : 'Nudge'}
        </Button>
      )}
    </span>
  );
}

/** Review Quote: this vendor's answers */
export function VendorAnswers({ p, q, actions }: { p: Project; q: ProjectQuote; actions: QuoteActions }) {
  const list = questionsOn(p.quoteRef).filter((x) => isFor(x, vendorId(q.pro)) || answerOn(p, q, x));
  if (!list.length)
    return (
      <>
        <p className="hc-medium">{actions.open ? 'You haven’t asked anything yet. Ask every vendor the same thing, and their answers show here.' : 'You didn’t ask any questions.'}</p>
        {actions.open && (
          <div className="hc-proj-row">
            <Button variant="secondary" size="small" leadingIcon="help" onClick={() => actions.onAskAll()}>
              Ask All Vendors
            </Button>
          </div>
        )}
      </>
    );
  return (
    <>
      {unanswered(p, q).length > 0 && (
        <div className="hc-qa-inrow">
          <span className="hc-small hc-muted">Answers In</span>
          <AnswersIn p={p} q={q} actions={actions} />
        </div>
      )}
      <ol className="hc-qa-list">
        {list.map((x) => (
          <li key={x.id}>
            <p className="hc-medium-semibold">{x.text}</p>
            <AnswerCell p={p} q={q} x={x} actions={actions} dated />
          </li>
        ))}
      </ol>
    </>
  );
}

/** The project: what the vendor you chose said before you chose them */
export function AgreedAnswers({ p, padding }: { p: Project; padding: 'medium' | 'large' }) {
  const q = p.quotes.find((x) => x.status === 'chosen');
  const list = q ? questionsOn(askRef(p)).flatMap((x) => (answerOn(p, q, x) ? [{ x, a: answerOn(p, q, x)! }] : [])) : [];
  if (!q || !list.length) return null;
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-proj-agreed">
      <div>
        <h2 id="hc-proj-agreed" className="hc-large-bold">
          What {q.pro} Agreed To
        </h2>
        <p className="hc-small hc-muted">Their answers to your questions, from the quote and since. If the work doesn’t match, this is your record.</p>
      </div>
      <ol className="hc-qa-list">
        {list.map(({ x, a }) => (
          <li key={x.id}>
            <p className="hc-medium-semibold">{x.text}</p>
            <AnswerView a={a} dated />
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Choosing: what could cost extra, and what they never answered (lines in the pop-up's list) */
export function ChooseNotes({ p, q }: { p: Project; q: ProjectQuote }) {
  const extra = questionsOn(p.quoteRef).filter((x) => answerOn(p, q, x)?.kind === 'extra');
  const left = unanswered(p, q).length;
  return (
    <>
      {extra.map((x) => (
        <li key={x.id} className="hc-medium">
          <Icon name="dollar-sign" size={20} /> {answerOn(p, q, x)!.amount ? `$${answerOn(p, q, x)!.amount} extra` : 'Costs extra'}: “{x.text}”
        </li>
      ))}
      {left > 0 && (
        <li className="hc-medium">
          <Icon name="warning" size={20} /> They haven’t answered {left === 1 ? 'one of your questions' : `${left} of your questions`} yet.
        </li>
      )}
    </>
  );
}
