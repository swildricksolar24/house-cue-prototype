import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { homeQuestions, type AskContext } from '../../questions/homeowner';
import { Field } from './_project-parts';
import { ChoiceChips } from './_task-fields';
import './_request-quotes.css';

/**
 * Review change (three steps in Request Quotes): the parts the steps add. Step 1 ends with a few questions from your agent
 * (questions/homeowner.ts); step 3 starts with your request at a glance, each half with Edit back to its step.
 */

/** Your agent's questions, once you stop typing: they don't change under you while you write */
export function AgentAsks({ about, answers, onAnswer, wanted, onWant }: { about: AskContext; answers: Record<string, string>; onAnswer: (id: string, a: string) => void; /** You handle it yourself: only when you ask for them */ wanted: boolean; onWant: () => void }) {
  const key = JSON.stringify(about);
  const [settled, setSettled] = useState(key);
  useEffect(() => {
    if (key === settled) return;
    const t = window.setTimeout(() => setSettled(key), 600);
    return () => window.clearTimeout(t);
  }, [key, settled]);
  if (!wanted)
    return (
      <Button variant="secondary" size="small" leadingIcon="agent" className="hc-rq-more" onClick={onWant}>
        See What My Agent Would Ask
      </Button>
    );
  const asks = homeQuestions(JSON.parse(settled) as AskContext, answers);
  const left = asks.filter((x) => !answers[x.id]).length;
  return (
    <div className="hc-rq-asks">
      {asks.map((x) => (
        <ChoiceChips key={x.id} label={x.q} options={x.options.map((o) => o.a)} value={answers[x.id] ?? ''} onChange={(a) => onAnswer(x.id, a)} other={false} />
      ))}
      <p className="hc-small hc-muted" aria-live="polite">
        {!asks.length ? 'Your agent is reading what you wrote…' : left === 0 ? 'Thanks, that’s all your agent needs.' : ''}
      </p>
    </div>
  );
}

export type ReviewRow = { label: string; value: ReactNode; wide?: boolean };
/** Half of your request at a glance: what's filled in, and Edit back to its step */
export function ReviewPart({ title, rows, onEdit }: { title: string; rows: (ReviewRow | false | undefined | '')[]; onEdit: () => void }) {
  return (
    <section className="hc-rq-review" aria-label={title}>
      <div className="hc-rq-review__head">
        <h4 className="hc-large-bold">{title}</h4>
        <Button variant="link" size="small" aria-label={`Edit ${title}`} onClick={onEdit}>
          Edit
        </Button>
      </div>
      <dl className="hc-proj-fields">
        {rows.map((r) => r && <Field key={r.label} label={r.label} value={r.value} wide={r.wide} />)}
      </dl>
    </section>
  );
}
