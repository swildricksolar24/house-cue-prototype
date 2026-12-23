import { MetricRow } from '../../components/MetricRow/MetricRow';
import { StatTile } from '../../components/StatTile/StatTile';
import { StatusPill } from '../../components/StatusPill/StatusPill';
import { QUESTIONS, SECTIONS, type Answers, type Metric, type Score } from './feedback';
import './feedback.css';

/*
 * Review change (richer reviews): what the answers add up to for a pro. Homeowners see it on the pro's profile (C15);
 * the pro sees the same numbers on Reviews and performance (V19), with Where to Improve.
 */

function Bar({ m, average }: { m: Metric; average?: number }) {
  return (
    <li className="hc-score__row">
      <span className="hc-small">{m.label}</span>
      <span className="hc-small hc-score__value">{m.share}%{average !== undefined && <span className="hc-visually-hidden">, average {average}%</span>}</span>
      <span className="hc-score__track" aria-hidden>
        <span className="hc-score__fill" style={{ width: `${m.share}%` }} />
        {average !== undefined && <span className="hc-score__avg" style={{ left: `${average}%` }} />}
      </span>
    </li>
  );
}

/** `average`: what pros like this one usually get, by question, marked on each bar; `averageLabel` says who that is */
export function Scorecard({ score, average, averageLabel }: { score: Score; average?: Record<string, number>; averageLabel?: string }) {
  const again = score.metrics.find((m) => m.key === 'again');
  return (
    <div className="hc-score">
      <div className="hc-score__tiles">
        {again && <StatTile label="Would Hire Again" value={`${again.share}%`} />}
        <StatTile label="Usual First Reply" value={score.reply} />
        <StatTile label="Usual Wait for a Quote" value={score.quote} />
      </div>
      {averageLabel && (
        <p className="hc-small hc-muted hc-score__legend">
          <span aria-hidden /> {averageLabel}
        </p>
      )}
      <div className="hc-score__groups">
        {SECTIONS.filter((s) => s.id !== 'again').map((s) => (
          <div key={s.id} className="hc-score__group">
            <h3 className="hc-medium-semibold">{s.id === 'response' ? 'Response' : s.title}</h3>
            <ul>
              {score.metrics
                .filter((m) => m.section === s.id)
                .map((m) => (
                  <Bar key={m.key} m={m} average={average?.[m.key]} />
                ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="hc-score__praise">
        <span className="hc-small hc-muted">Most mentioned</span>
        {score.praise.map((p) => (
          <StatusPill key={p.label} label={`${p.label} · ${p.count}`} tone="neutral" />
        ))}
      </div>
    </div>
  );
}

/** The pro's lowest three, with what would raise each */
export function WhereToImprove({ score }: { score: Score }) {
  const low = [...score.metrics].sort((a, b) => a.share - b.share).slice(0, 3);
  return (
    <ul className="hc-score__tips">
      {low.map((m) => (
        <li key={m.key}>
          <span className="hc-medium-semibold">
            {m.label}: {m.share}%
          </span>
          <span className="hc-small hc-muted">{m.tip}</span>
        </li>
      ))}
    </ul>
  );
}

/** One review's answers, question by question */
export function AnswerList({ answers }: { answers: Answers }) {
  return (
    <div className="hc-score__answers">
      {QUESTIONS.filter((q) => answers[q.key]).map((q) => (
        <MetricRow key={q.key} label={SHORT[q.key]} value={q.many ? answers[q.key].split(',').join(', ') : answers[q.key]} />
      ))}
    </div>
  );
}
const SHORT: Record<string, string> = {
  done: 'Finished',
  praise: 'Stood out',
  quality: 'Quality',
  arrival: 'Arrival',
  clean: 'Left the place',
  price: 'Price',
  matched: 'Matched the quote',
  reply: 'First reply',
  quote: 'Wait for the quote',
  updates: 'Kept informed',
  again: 'Would hire again',
};
