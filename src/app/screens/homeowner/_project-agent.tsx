import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { ensureQuoteConvo } from '../../messages/store';
import { NO_PICKS, picked, QuestionPicker } from '../../questions/Questions';
import { questionsOn, vendorId } from '../../questions/store';
import { FormDialog } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { FeedbackLine, type FeedbackOn } from './_agent-feedback';
import { projectMoney as money, setProjectState, type HistoryEvent, type Project } from './_project-data';
import { HistoryRow, partyFor } from './_project-parts';
import { canWrite, coverEnded, effectOf, GOAL_STATE, goalsOn, healthOf, mattersOn, planOf, readyFor, quietables, record, spendLimit, watchOn, type Goal, type Need, type Say } from './_project-watch';
import { QuietButtons, QuietList } from './_quiet-ui';
import { answerOn, answerSoon, askQuestions, askRef, ideasFor } from './_quote-questions';
import { saveDeadline } from './_request-changes';
import './_project-agent.css';

/**
 * Review change (projects your agent watches, _project-watch.ts): your agent's update and what you're aiming for on
 * Overview; the plan (what's next, what moved, getting ready, questions for the pro) on Plan; and Activity, everything
 * and done by you, your agent and the pro, with each message as it was sent.
 */
type Pad = 'medium' | 'large';
const TAB_OF: Record<Goal['key'], Need['tab']> = { finish: 'plan', cost: 'payments', right: 'work' };

function List({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="hc-pa-side">
      <h3 className="hc-small-bold hc-muted">{title}</h3>
      {children}
    </div>
  );
}

/** Finish By, cost and Done Right, each a way to where it's kept */
function Goals({ p, onTab }: { p: Project; onTab: (tab: string) => void }) {
  return (
    <ul className="hc-pa-goals" aria-label="What we’re aiming for">
      {goalsOn(p).map((g) => (
        <li key={g.key}>
          <button type="button" className="hc-pa-goal hc-focus-ring" onClick={() => onTab(TAB_OF[g.key])}>
            <span className="hc-small hc-muted">{g.label}</span>
            <span className="hc-large-bold">{g.value}</span>
            <span className="hc-small hc-muted">{g.note}</span>
            <StatusPill {...GOAL_STATE[g.state]} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Overview, first: how it's going, in your agent's words */
export function AgentUpdate({ p, padding, onTab, onCheckIn, onFeedback, onHandOver }: { p: Project; padding: Pad; onTab: (tab: string) => void; onCheckIn: () => void; onFeedback: (on: FeedbackOn) => void; /** Your agent takes it on again */ onHandOver: () => void }) {
  if (p.selfRun)
    return (
      <Card padding={padding} gap={3} aria-labelledby="hc-pa-update">
        <h2 id="hc-pa-update" className="hc-large-bold">
          What You’re Aiming For
        </h2>
        <Goals p={p} onTab={onTab} />
        <QuietList key={p.id} only="line" items={quietables(p, watchOn(p)?.quiet ?? [])} />
        <div className="hc-proj-row">
          <p className="hc-small hc-muted">You’re managing the pro on this one, so your agent stays out of it.</p>
          <Button variant="secondary" size="small" leadingIcon="agent" onClick={onHandOver}>
            Have My Agent Watch It
          </Button>
        </div>
      </Card>
    );
  const w = watchOn(p);
  if (!w) return null;
  const open = !p.closed;
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-pa-update" className="hc-pa-update">
      <div className="hc-pa-head">
        <Icon name="agent" size={24} />
        <ExplainedTitle k="project-watch">
          <h2 id="hc-pa-update" className="hc-large-bold">
            Your Agent’s Update
          </h2>
        </ExplainedTitle>
        <StatusPill label={w.health.label} tone={w.health.tone} />
      </div>
      <div>
        <p className="hc-large-bold">{w.title}</p>
        <p className="hc-medium">{w.body}</p>
      </div>
      <Goals p={p} onTab={onTab} />
      <div className="hc-pa-sides">
        <List title="What I’m Doing">
          <ul className="hc-pf-bullets hc-pf-bullets--good">
            {w.doing.map((x) => (
              <li key={x} className="hc-medium">
                <Icon name="check" size={20} /> {x}
              </li>
            ))}
          </ul>
        </List>
        <List title="What I Need From You">
          {w.needs.length ? (
            <ul className="hc-pa-needs">
              {w.needs.map((n) => (
                <li key={n.id} className="hc-medium">
                  <span>{n.text}</span>
                  <div className="hc-need-foot">
                    <Button variant="secondary" size="small" onClick={() => onTab(n.tab)}>
                      {n.go}
                    </Button>
                    <QuietButtons item={quietables(p, [n])[0]} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hc-medium">Nothing right now. I’ll tell you if that changes.</p>
          )}
          <QuietList key={p.id} only="line" items={quietables(p, w.quiet)} />
        </List>
      </div>
      {w.unsure && (
        <p className="hc-small hc-take__unsure">
          <Icon name="help" size={16} /> <span>What I can’t tell from here: {w.unsure}</span>
        </p>
      )}
      <div className="hc-proj-row">
        {open && canWrite(p) && (
          <Button variant="secondary" size="small" leadingIcon="chat" disabled={p.mine.checkin === 'asked'} onClick={onCheckIn}>
            {p.mine.checkin === 'asked' ? 'Waiting for Their Reply' : 'Check In With the Pro'}
          </Button>
        )}
        <FeedbackLine p={p} on="watch" onFeedback={onFeedback} />
      </div>
    </Card>
  );
}

/* ---------------- Plan ---------------- */

/** They asked to come later: what it does to your date, and your answer */
export function LateNote({ p, onYes, onOther }: { p: Project; onYes: () => void; onOther: () => void }) {
  const late = p.mine.late;
  if (!late) return null;
  return (
    <div className="hc-pa-note" role="group" aria-label="New time">
      <Icon name="schedule" size={20} />
      <div>
        <p className="hc-medium-semibold">
          {p.pro?.name} asked to come {late.when} instead
        </p>
        <p className="hc-small">
          “{late.why}” {effectOf(p, late.when)}
        </p>
        <div className="hc-proj-row">
          <Button size="small" onClick={onYes}>
            That Works
          </Button>
          <Button size="small" variant="secondary" onClick={onOther}>
            Pick Another Time
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PlanCard({ p, padding, late, onGoals }: { p: Project; padding: Pad; late: ReactNode; onGoals: () => void }) {
  const h = healthOf(p);
  // How they're holding up isn't something your agent can see when the vendor isn't on HouseCue
  const matters = p.outside ? [] : mattersOn(p);
  const limit = spendLimit(p);
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-pa-plan">
      <div className="hc-proj-card-head">
        <div className="hc-pa-head">
          <ExplainedTitle k="project-plan">
            <h2 id="hc-pa-plan" className="hc-large-bold">
              The Plan
            </h2>
          </ExplainedTitle>
          {h && <StatusPill label={h.label} tone={h.tone} />}
        </div>
        {!p.closed && (
          <Button variant="secondary" size="small" leadingIcon="flag" onClick={onGoals}>
            {p.outside ? 'Set Deadline and Limit' : p.needBy || limit !== undefined ? 'Change Goals' : 'Set Goals'}
          </Button>
        )}
      </div>
      {late}
      <ol className="hc-proj-flow">
        {planOf(p).map((m) => (
          <li key={m.key} className={`hc-proj-flow__step hc-proj-flow__step--${m.state}`}>
            <span className="hc-proj-flow__dot" aria-hidden>
              {m.state === 'done' ? <Icon name="check" size={16} /> : m.state === 'frozen' ? <Icon name="warning" size={16} /> : null}
            </span>
            <div>
              <p className="hc-medium-semibold">{m.title}</p>
              <p className="hc-small hc-muted">{[m.who, m.detail].filter(Boolean).join(' · ')}</p>
            </div>
            <span className="hc-small hc-pa-when">
              {m.when}
              {m.was && <s className="hc-muted">{m.was}</s>}
            </span>
          </li>
        ))}
      </ol>
      {matters.length > 0 && (
        <List title="What Matters Most to You, So Far">
          <dl className="hc-proj-fields">
            {matters.map((m) => (
              <div key={m.name} className="hc-proj-field">
                <dt className="hc-small hc-muted">{m.name}</dt>
                <dd className="hc-medium">{m.now}</dd>
              </div>
            ))}
          </dl>
        </List>
      )}
    </Card>
  );
}

/** Before they come: what to do, and how they get in */
export function ReadyCard({ p, padding, onAccess }: { p: Project; padding: Pad; onAccess: () => void }) {
  const list = readyFor(p);
  const ticked = p.mine.ready ?? [];
  const n = list.filter((x) => ticked.includes(x.id)).length;
  const access = p.mine.access;
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pa-ready">
      <div className="hc-proj-card-head">
        <h2 id="hc-pa-ready" className="hc-large-bold">
          Get Ready for the Visit
        </h2>
        <span className="hc-small hc-muted">
          {n} of {list.length} done
        </span>
      </div>
      {p.mine.plan?.prep && <p className="hc-small hc-muted">{p.pro?.name} keeps this list, so it can change before they come.</p>}
      <ul className="hc-pa-checks">
        {list.map((x) => (
          <li key={x.id}>
            <Checkbox
              checked={ticked.includes(x.id)}
              onChange={() => setProjectState(p.id, (s) => ({ ...s, ready: s.ready?.includes(x.id) ? s.ready.filter((y) => y !== x.id) : [...(s.ready ?? []), x.id] }))}
              label={
                <span className="hc-pa-check">
                  {x.text}
                  {x.why && <span className="hc-small hc-muted">{x.why}</span>}
                </span>
              }
            />
          </li>
        ))}
      </ul>
      <div className="hc-pa-access">
        <div>
          <p className="hc-small hc-muted">How They Get In</p>
          <p className="hc-medium-semibold">{access ? access.how : 'Not said yet'}</p>
          <p className="hc-small hc-muted">{access?.note ? `“${access.note}” ` : ''}{p.outside ? 'Tell them yourself: they’re not on HouseCue.' : 'They only see this once they’re on the way.'}</p>
        </div>
        <Button variant="secondary" size="small" onClick={onAccess}>
          {access ? 'Change' : 'Say How'}
        </Button>
      </div>
    </Card>
  );
}

const FIRST = 3;
/** Questions for the pro you hired: what your agent would ask now, and what they haven't answered */
export function ProjectAsk({ p, padding, onSay }: { p: Project; padding: Pad; onSay: (message: string) => void }) {
  const [picks, setPicks] = useState(NO_PICKS);
  const [shown, setShown] = useState(FIRST);
  const q = p.quotes.find((x) => x.status === 'chosen');
  if (!q || !p.pro || !canWrite(p)) return null;
  const id = vendorId(q.pro);
  const ideas = p.selfRun ? [] : ideasFor(p, id);
  const left = ideas.filter((x, i) => i >= shown && !picks.list.includes(x.text)).length;
  const open = questionsOn(askRef(p)).filter((x) => (!x.to || x.to.includes(id)) && !answerOn(p, q, x));
  const send = () => {
    ensureQuoteConvo(partyFor(q.pro, p.pro!.trade), askRef(p), p.title, [], { project: p.ref });
    const texts = picked(picks);
    onSay(askQuestions(p, texts, ideas, q));
    record(p, { by: 'you', title: `Asked ${plural(texts.length, 'question')}`, words: texts.join(' ') });
    answerSoon(askRef(p), id);
    setPicks(NO_PICKS);
  };
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pa-ask">
      <div className="hc-qa-head">
        <h2 id="hc-pa-ask" className="hc-large-bold">
          Ask {q.pro}
        </h2>
        {ideas.length > FIRST && (
          <Button variant="secondary" size="small" leadingIcon="agent" className="hc-qa-generate" disabled={!left} onClick={() => setShown(ideas.length - left + 4)}>
            Generate More Questions
          </Button>
        )}
      </div>
      {open.length > 0 && (
        <ul className="hc-qa-asked">
          {open.map((x) => (
            <li key={x.id}>
              <div>
                <p className="hc-medium">{x.text}</p>
                <p className="hc-small hc-muted">Waiting for their answer</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="hc-small hc-muted">{ideas.length ? 'What your agent would ask now that they’re hired. Tick any, or type your own.' : 'Type what you want to know.'} Their answers are kept with the project.</p>
      <QuestionPicker ideas={ideas} value={picks} onChange={setPicks} first={FIRST} limit={shown} />
      <div>
        <Button size="small" disabled={!picked(picks).length} onClick={send}>
          Ask {q.pro}
        </Button>
      </div>
    </Card>
  );
}

/** Done: what's still covered, and what to do if it comes back */
export function AfterCard({ p, padding, onGood, onBack }: { p: Project; padding: Pad; onGood: () => void; onBack: () => void }) {
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-pa-after">
      <h2 id="hc-pa-after" className="hc-large-bold">
        After the Work
      </h2>
      <dl className="hc-proj-fields">
        {p.warranty && (
          <div className="hc-proj-field">
            <dt className="hc-small hc-muted">{coverEnded(p) ? 'Warranty Ended' : 'Covered Until'}</dt>
            <dd className="hc-medium">
              {p.warranty.until} · {p.warranty.label}
            </dd>
          </div>
        )}
        {p.money.holdback && (
          <div className="hc-proj-field">
            <dt className="hc-small hc-muted">Still Held for You</dt>
            <dd className="hc-medium">
              {money(p.money.holdback.amount)} until {p.money.holdback.until}
            </dd>
          </div>
        )}
      </dl>
      {p.mine.cameBack ? (
        <p className="hc-medium">
          You said: “{p.mine.cameBack}” {p.pro?.name} has been asked to come back.
        </p>
      ) : (
        <>
          <p className="hc-medium">{p.mine.stillGood ? 'You said it’s still working. If that changes, say so here.' : 'Is it still working as it should?'}</p>
          <div className="hc-proj-row">
            {!p.mine.stillGood && (
              <Button variant="secondary" size="small" leadingIcon="check" onClick={onGood}>
                Still Working
              </Button>
            )}
            <Button variant="secondary" size="small" leadingIcon="warning" onClick={onBack}>
              Something Came Back
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------------- Activity ---------------- */

const whoOf = (e: HistoryEvent) => (e.by === 'You' ? 'you' : e.by === 'Your agent' ? 'agent' : 'pro');
/** Everything said and done, newest first, by anyone or one of you; and how your agent speaks for you */
export function ActivityTab({ p, padding }: { p: Project; padding: Pad }) {
  const [who, setWho] = useState<'all' | 'agent' | 'pro' | 'you'>('all');
  const count = (w: typeof who) => (w === 'all' ? p.history.length : p.history.filter((e) => whoOf(e) === w).length);
  const list = p.history.filter((e) => who === 'all' || whoOf(e) === who);
  const tell = p.mine.voice === 'tell';
  const voice = (v: 'ask' | 'tell') => setProjectState(p.id, (s) => ({ ...s, voice: v }));
  return (
    <div className="hc-proj-stack">
      <Card padding={padding} gap={3} aria-labelledby="hc-pa-activity">
        <div className="hc-proj-card-head">
          <ExplainedTitle k="project-activity">
            <h2 id="hc-pa-activity" className="hc-large-bold">
              Activity Log
            </h2>
          </ExplainedTitle>
        </div>
        {!p.outside && p.pro && <p className="hc-small hc-muted">What each of you did, newest first. Your chats are in Conversations.</p>}
        <ChipGroup role="group" aria-label="Whose activity">
          {(['all', 'agent', 'pro', 'you'] as const)
            .filter((w) => w === 'all' || count(w))
            .map((w) => (
              <Chip key={w} size="small" selected={who === w} onClick={() => setWho(w)}>
                {`${{ all: 'Everyone', agent: 'Your Agent', pro: p.pro?.name ?? 'The Pro', you: 'You' }[w]} · ${count(w)}`}
              </Chip>
            ))}
        </ChipGroup>
        <ol className="hc-proj-history">
          {list.map((h) => (
            <HistoryRow key={h.id} h={h} />
          ))}
        </ol>
      </Card>
      {canWrite(p) && !p.selfRun && !p.closed && (
        <Card padding={padding} gap={3} aria-labelledby="hc-pa-voice">
          <h2 id="hc-pa-voice" className="hc-large-bold">
            When Your Agent Writes to {p.pro!.name}
          </h2>
          <ChipGroup role="radiogroup" aria-labelledby="hc-pa-voice">
            <Chip size="small" role="radio" aria-checked={!tell} selected={!tell} onClick={() => voice('ask')}>
              Show Me First
            </Chip>
            <Chip size="small" role="radio" aria-checked={tell} selected={tell} onClick={() => voice('tell')}>
              Send It and Tell Me
            </Chip>
          </ChipGroup>
          <p className="hc-small hc-muted">{tell ? 'It sends right away.' : 'You see each message, and can change it, before it goes.'} Either way it’s kept here word for word, and it never approves a charge, verifies work or pays for you.</p>
        </Card>
      )}
    </div>
  );
}

/* ---------------- Pop-ups ---------------- */

/** What your agent is about to say in your name: change it, or send it */
export function SayDialog({ p, say, onSend, onCancel }: { p: Project; say: Say; onSend: (words: string) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title={`Your Agent’s Message to ${p.pro?.name}`}
      description="It goes in your name, marked as from your agent. Change anything you like."
      fields={[
        {
          key: 'words',
          label: 'Message',
          missingText: 'Write a message.',
          field: { kind: 'custom', render: (value, onChange, _v, error) => <Input label="Message" required type="multiline" rows={4} value={value} onValueChange={onChange} error={error} /> },
        },
      ]}
      values={{ words: say.words }}
      submitLabel="Send"
      onSave={(v) => onSend(v.words)}
      onCancel={onCancel}
    />
  );
}

export function GoalsDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  const limit = spendLimit(p);
  return (
    <FormDialog
      title={p.outside ? 'Deadline and Limit' : 'Your Goals'}
      description={p.outside ? 'Kept here for you. The vendor doesn’t see them.' : `${p.selfRun ? 'What you’re holding this project to.' : 'What your agent holds this project to.'} ${canWrite(p) ? `${p.pro!.name} is told the date, never the limit.` : ''}`}
      fields={[
        { key: 'needBy', label: 'Finish by', optional: true, field: { kind: 'date', placeholder: 'No date' } },
        { key: 'limit', label: 'Spend no more than', optional: true, field: { kind: 'number', placeholder: p.price ? `e.g. ${Math.ceil((p.price * 1.2) / 10) * 10}` : 'e.g. 250' }, validate: (v) => (v && !(Number(v) > 0) ? 'Enter an amount above 0.' : undefined) },
      ]}
      values={{ needBy: p.needBy ?? '', limit: limit === undefined ? '' : String(limit) }}
      submitLabel={p.outside ? 'Save' : 'Save Goals'}
      onSave={(v) => {
        const next = v.limit ? Number(v.limit) : undefined;
        const told = saveDeadline(p, v.needBy);
        if (next !== limit) record(p, { by: 'you', title: next ? `Set a limit of ${money(next)}` : 'Took the spending limit off', detail: 'Only you and your agent see this' }, (s) => ({ ...s, goals: { ...s.goals, limit: next } }));
        onDone(told || (p.outside ? 'Saved.' : 'Goals saved.'));
      }}
      onCancel={onCancel}
    />
  );
}

export function AccessDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title="How They Get In"
      description={p.outside ? 'Kept here for you. Tell them yourself.' : `${p.pro?.name ?? 'The pro'} sees this only once they’re on the way.`}
      fields={[
        { key: 'how', label: 'Who lets them in', field: { kind: 'select', options: ['I’ll be home', 'Someone else will be home', 'Lockbox or door code'] } },
        { key: 'note', label: 'Anything they need', optional: true, field: { kind: 'text', placeholder: 'e.g. Use the side gate' } },
      ]}
      values={{ how: p.mine.access?.how ?? 'I’ll be home', note: p.mine.access?.note ?? '' }}
      submitLabel="Save"
      onSave={(v) => (record(p, { by: 'you', title: 'Said how they get in', detail: v.how }, (s) => ({ ...s, access: { how: v.how, note: v.note || undefined } })), onDone('Saved.'))}
      onCancel={onCancel}
    />
  );
}
