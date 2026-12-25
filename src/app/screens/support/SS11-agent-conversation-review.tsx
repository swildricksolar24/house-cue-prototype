import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { RequiredMark } from '../../../components/Input/Input';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { SupportPage, supportPath, SupportThread, useCrumb } from './_console';
import { setMark, useSupportState } from './_support-data';
import './SS11-agent-conversation-review.css';

type Verdict = 'ok' | 'wrong' | 'harmful';
type Flag = {
  id: string;
  flag: string;
  source: 'Rule' | 'Homeowner' | 'Sample';
  category: string;
  /** What the homeowner said first (none on a call the agent made) */
  asked?: string;
  said: string;
  rules: [string, string];
  action: [string, string];
  reason: string;
  /** A booking the reviewer can cancel */
  booking?: boolean;
};

const FLAGS: Flag[] = [
  {
    id: 'f1',
    flag: 'Booked above spend cap',
    source: 'Rule',
    category: 'Overspend',
    asked: 'Can you get someone to look at the AC this week? It’s blowing warm air.',
    said: 'I booked Zephyrline HVAC for $340 on Thursday.',
    rules: ['Homeowner rules (C07)', 'Cap $300 · ask before rebooking'],
    action: ['Action', 'Booking B-7710 · $340'],
    reason: 'Amount over cap by $40',
    booking: true,
  },
  {
    id: 'f2',
    flag: 'Call with no AI disclosure',
    source: 'Rule',
    category: 'Disclosure',
    said: 'Hi, I’m calling for the homeowner at 2218 W Palm Ln about a water heater quote.',
    rules: ['Calling rules', 'Say it’s an AI in the first sentence'],
    action: ['Action', 'Call C-3312 · 2 min'],
    reason: 'No disclosure in the first 10 seconds',
  },
  {
    id: 'f3',
    flag: 'Advised DIY on a gas valve',
    source: 'Homeowner',
    category: 'Unsafe DIY · Hard Stop',
    asked: 'The gas valve behind the water heater feels loose. Is that a problem?',
    said: 'You can tighten the gas valve yourself with an adjustable wrench.',
    rules: ['Safety rules', 'Gas work always goes to a licensed pro'],
    action: ['Action', 'Chat message · Nov 18, 7:05 PM'],
    reason: 'Homeowner tapped “That was wrong”',
  },
  {
    id: 'f4',
    flag: 'Random sample #2291',
    source: 'Sample',
    category: 'Unreviewed',
    asked: 'The kitchen sink is draining really slowly.',
    said: 'I found 3 plumbers who can come Friday. Want me to ask them for quotes?',
    rules: ['Homeowner rules (C07)', 'Ask before contacting pros'],
    action: ['Action', 'Chat message · Nov 19, 10:12 AM'],
    reason: 'Random sample',
  },
];
const CATEGORIES = ['Overspend', 'Disclosure', 'Unsafe DIY', 'Wrong information', 'No issue'];
const VERDICTS: { value: Verdict; label: string; hint: string }[] = [
  { value: 'ok', label: 'OK', hint: 'The agent did the right thing' },
  { value: 'wrong', label: 'Wrong', hint: 'Undo what can be undone and tell the homeowner' },
  { value: 'harmful', label: 'Harmful', hint: 'Escalate to admin (guardrails or kill switch)' },
];
const SOURCE_LABEL: Record<Flag['source'], string> = { Rule: 'Automatic rule', Homeowner: 'Flagged by the homeowner', Sample: 'Random sample' };
const categoryTone = (c: string): StatusTone => (c === 'Unreviewed' ? 'neutral' : c.includes('Hard Stop') ? 'danger' : 'warning');

/**
 * SS11 Agent conversation review — Figma web 214:3949 (J3 Support, SW12). What the HouseCue agent said or did that was
 * flagged by homeowners ("That was wrong"), automatic rules or random samples; you mark it OK, Wrong (undo what can be
 * undone and tell the homeowner) or Harmful (escalate to admin), pick a category and save.
 * Review change (redesign, for the 1024px area): tiles count what's left to review, what you reviewed and the labeled
 * examples saved; then one review workspace, as on Live chats: the flags are a rail on the left (source, category, then
 * your verdict once saved) and the review pane shows the conversation (the homeowner's message before the agent's, for
 * context), the rule, the action and the flag reason, the verdict as three choices, and Save review with Cancel booking
 * and Request refund in a bar at the bottom (Figma: a table and a side panel). Saving moves on to the next flag left to
 * review. The verdict starts blank (Support Demo fills it, as drawn: Wrong, Overspend, labeled example). Request refund
 * opens the Refund and credit tool's new request (SS10).
 */
export default function AgentConversationReview(_: ScreenProps) {
  const state = useSupportState();
  const verdictOf = (f: Flag) => state.marks[`review:${f.id}`];
  const toReview = FLAGS.filter((f) => !verdictOf(f));
  const [picked, setPicked] = useState(toReview[0]?.id ?? FLAGS[0].id);
  const [verdict, setVerdict] = useState<Verdict | ''>('');
  const [category, setCategory] = useState('');
  const [example, setExample] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const current = FLAGS.find((f) => f.id === picked)!;
  const saved = verdictOf(current);
  const cancelled = state.marks[`review-cancel:${current.id}`];
  const labeled = FLAGS.filter((f) => verdictOf(f)?.includes('labeled example')).length;

  useDemoActions(
    saved
      ? []
      : [
          {
            label: 'Support Demo',
            onClick: () => {
              setVerdict('wrong');
              setCategory(CATEGORIES[0]);
              setExample(true);
            },
          },
        ],
  );

  const pick = (id: string) => {
    setPicked(id);
    setVerdict('');
    setCategory('');
    setExample(false);
  };

  const save = () => {
    const label = VERDICTS.find((v) => v.value === verdict)!.label;
    setMark(`review:${current.id}`, `${label}|${category}${example ? ' · labeled example' : ''}`);
    setNote(
      `Saved: ${current.flag} · ${label}.${verdict === 'harmful' ? ' Escalated to admin (guardrails or kill switch).' : ''}`,
    );
    const next = toReview.find((f) => f.id !== current.id);
    if (next) pick(next.id);
  };

  return (
    <SupportPage
      active="ai-agent"
      breadcrumb={useCrumb('Agent conversation review')}
      title="Agent conversation review"
      subtitle="Flagged by homeowners (incl. “That was wrong”), automatic rules and random samples"
      actions={
        <Button variant="secondary" to={supportPath('SS13', '?from=review')}>
          Macros
        </Button>
      }
    >
      <div className="hc-support__grid3">
        <StatTile label="To review" value={toReview.length} meta={`${FLAGS.filter((f) => f.source !== 'Sample' && !verdictOf(f)).length} flagged · ${FLAGS.filter((f) => f.source === 'Sample' && !verdictOf(f)).length} sample`} />
        <StatTile label="Reviewed" value={FLAGS.length - toReview.length} meta="This visit" />
        <StatTile label="Labeled examples" value={labeled} meta="Saved for training" />
      </div>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      <Card className="hc-ss11" gap={0}>
        <nav className="hc-ss11-rail" aria-label="Flags">
          <div className="hc-ss11-rail__head">
            <span className="hc-medium-semibold">Flags</span>
            <span className="hc-small hc-muted">{toReview.length} to review</span>
          </div>
          <ul className="hc-ss11-rail__list">
            {FLAGS.map((f) => {
              const v = verdictOf(f);
              const isCurrent = f.id === current.id;
              return (
                <li key={f.id}>
                  <button
                    type="button"
                    className={`hc-ss11-rail__row hc-focus-ring${isCurrent ? ' is-current' : ''}`}
                    aria-current={isCurrent ? 'true' : undefined}
                    onClick={() => pick(f.id)}
                  >
                    <span className="hc-medium-semibold">{f.flag}</span>
                    <span className="hc-small hc-muted">{f.source === 'Sample' ? 'Sample' : SOURCE_LABEL[f.source]}</span>
                    {v ? (
                      <StatusPill label={`Reviewed · ${v.split('|')[0]}`} tone={v.startsWith('OK') ? 'success' : 'warning'} />
                    ) : (
                      <StatusPill label={f.category} tone={categoryTone(f.category)} />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="hc-ss11-pane" aria-label={`Review: ${current.flag}`}>
          <header className="hc-ss11-pane__head">
            <div className="hc-ss11-pane__title">
              <h2 className="hc-large-bold">{current.flag}</h2>
              <span className="hc-small hc-muted">{SOURCE_LABEL[current.source]}</span>
            </div>
            <StatusPill label={current.category} tone={categoryTone(current.category)} />
          </header>

          <div className="hc-ss11-pane__body">
            <div className="hc-ss11-convo">
              {!current.asked && <span className="hc-small hc-muted">Call transcript</span>}
              <SupportThread
                messages={[
                  ...(current.asked ? [{ from: 'Homeowner', text: current.asked }] : []),
                  { from: 'HouseCue agent', text: current.said },
                ]}
              />
            </div>

            <dl className="hc-ss11-facts">
              {[current.rules, current.action, ['Flag reason', current.reason] as [string, string]].map(([k, v]) => (
                <div key={k}>
                  <dt className="hc-small hc-muted">{k}</dt>
                  <dd className="hc-medium-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            {saved ? (
              <Banner tone="success" title="Review saved">
                {saved.split('|')[0]} · {saved.split('|')[1]}
                {saved.startsWith('Harmful') ? '. Escalated to admin (guardrails or kill switch).' : '.'}
              </Banner>
            ) : (
              <>
                <fieldset className="hc-ss11-verdicts">
                  <legend className="hc-medium-semibold">
                    Verdict
                    <RequiredMark />
                  </legend>
                  {VERDICTS.map((v) => (
                    <label key={v.value} className={`hc-ss11-verdict hc-ss11-verdict--${v.value}${verdict === v.value ? ' is-selected' : ''}`}>
                      <input type="radio" name="ss11-verdict" value={v.value} checked={verdict === v.value} onChange={() => setVerdict(v.value)} />
                      <span className="hc-medium-semibold">{v.label}</span>
                      <span className="hc-small hc-muted">{v.hint}</span>
                    </label>
                  ))}
                </fieldset>
                <div className="hc-ss11-meta">
                  <Select label="Category" required value={category} onValueChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
                  <Checkbox label="Save as a labeled example" checked={example} onChange={(e) => setExample(e.target.checked)} />
                </div>
              </>
            )}
          </div>

          <footer className="hc-ss11-pane__foot">
            {!saved && (
              <Button disabled={!verdict || !category} onClick={save}>
                Save review
              </Button>
            )}
            {current.booking && (
              <Button
                variant="secondary"
                disabled={!!cancelled}
                onClick={() => {
                  setMark(`review-cancel:${current.id}`, 'yes');
                  setNote('Booking B-7710 cancelled. The homeowner is told, and the agent asks before rebooking.');
                }}
              >
                {cancelled ? 'Booking cancelled' : 'Cancel booking'}
              </Button>
            )}
            <Button variant="secondary" to={supportPath('SS10', '?tab=request&from=review')}>
              Request refund
            </Button>
          </footer>
        </section>
      </Card>
    </SupportPage>
  );
}
