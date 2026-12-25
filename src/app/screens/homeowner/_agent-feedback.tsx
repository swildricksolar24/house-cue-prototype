import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { FormDialog } from '../../shells/EditDialog';
import '../../standing/standing.css';
import { setProjectState, type Project } from './_project-data';

/**
 * Review change (what your agent says about a request): telling it how it did, so it does better: helpful or not, what was
 * off (needed when it wasn't) and anything it should know. On Agent's Read on the Job, What Could Raise the Price and its
 * take on each quote, each with its own. Kept with the request; you can change it.
 */
/** What the feedback is on: 'job', 'raise', or a take by the pro's name ('take:Roadrunner Rooter') */
export type FeedbackOn = 'job' | 'raise' | 'watch' | `change:${string}` | `take:${string}`;
export type AgentFeedback = { kind: 'good' | 'off'; reasons: string[]; note?: string };

const ABOUT = {
  job: { ask: 'How was its read on the job?', off: ['Not My Problem', 'Missing Something', 'Doesn’t Fit My Home', 'Too Basic', 'Too Technical', 'I Disagree'], eg: 'The tank was flushed two years ago' },
  raise: { ask: 'How was its list of what could raise the price?', off: ['Doesn’t Fit My Home', 'Already Checked or Fixed', 'Missing Something', 'Prices Look Wrong', 'Too Technical', 'I Disagree'], eg: 'The drain valve was replaced last year' },
  watch: { ask: 'How is it doing on this project?', off: ['Missed Something', 'Got the Status Wrong', 'Asked Me Too Much', 'Didn’t Tell Me in Time', 'Too Much Detail', 'I Disagree'], eg: 'Tell me the day before, not the same day' },
  change: { ask: 'How was its advice on this change?', off: ['Wrong About the Price', 'Wrong About the Work', 'Missing Something', 'Too Cautious', 'Too Quick to Say Yes', 'I Disagree'], eg: 'We talked about this part on the phone' },
  take: { ask: '', off: ['Wrong About the Price', 'Wrong About the Pro', 'Missing Something', 'Not What Matters to Me', 'Too Harsh', 'Too Generous', 'I Disagree'], eg: 'A neighbor used them and was happy' },
};
const about = (on: FeedbackOn) => (on === 'job' || on === 'raise' || on === 'watch' ? ABOUT[on] : on.startsWith('change:') ? ABOUT.change : { ...ABOUT.take, ask: `How was its take on ${on.slice(5)}?` });
const read = (v?: string): string[] => (v ? v.split('|') : []);

/** Give Feedback, or what you said and a way to change it */
export function FeedbackLine({ p, on, onFeedback }: { p: Project; on: FeedbackOn; onFeedback: (on: FeedbackOn) => void }) {
  const told = p.mine.agentFeedback?.[on];
  return (
    <div className="hc-proj-row">
      <Button variant="secondary" size="small" leadingIcon={told ? 'edit' : 'review'} aria-haspopup="dialog" aria-label={`${told ? 'Change Feedback' : 'Give Feedback'}: ${about(on).ask}`} onClick={() => onFeedback(on)}>
        {told ? 'Change Feedback' : 'Give Feedback'}
      </Button>
      {(told || on === 'job') && <span className="hc-small hc-muted">{told ? `You said ${told.kind === 'good' ? 'this was helpful' : `it wasn’t quite right (${told.reasons.join(', ')})`}. Thanks.` : 'Was this right? Tell your agent, so it does better.'}</span>}
    </div>
  );
}

export function AgentFeedbackDialog({ p, on: target, onDone, onCancel }: { p: Project; on: FeedbackOn; onDone: (message: string) => void; onCancel: () => void }) {
  const before = p.mine.agentFeedback?.[target];
  const { ask, off, eg } = about(target);
  return (
    <FormDialog
      title="Help Your Agent Improve"
      description="Only your agent sees this, not the vendors. It uses it for this request and the next ones."
      fields={[
        {
          key: 'kind',
          label: 'How It Did',
          missingText: 'Pick one.',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error) => (
              <div className="hc-feedback">
                <p className="hc-medium-semibold">
                  {ask}
                  <RequiredMark />
                </p>
                <div className="hc-feedback" role="radiogroup" aria-label={ask}>
                  <OptionCard title="Helpful" description="It told me what I needed to know." selected={value === 'good'} onClick={() => onChange('good')} />
                  <OptionCard title="Not Quite Right" description="Something was wrong, missing or hard to follow." selected={value === 'off'} onClick={() => onChange('off')} />
                </div>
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
          key: 'reasons',
          label: 'What Was Off',
          optional: (v) => v.kind !== 'off',
          missingText: 'Pick at least one, so your agent knows what to fix.',
          field: {
            kind: 'custom',
            render: (value, onChange, v, error) => {
              const on = read(value);
              return v.kind === 'off' ? (
                <div className="hc-feedback">
                  <p className="hc-medium-semibold">
                    What was off? Pick any that fit.
                    <RequiredMark />
                  </p>
                  <ChipGroup role="group" aria-label="What was off">
                    {off.map((r) => (
                      <Chip key={r} size="small" selected={on.includes(r)} onClick={() => onChange((on.includes(r) ? on.filter((x) => x !== r) : [...on, r]).join('|'))}>
                        {r}
                      </Chip>
                    ))}
                  </ChipGroup>
                  {error && (
                    <p className="hc-small hc-qa-error" role="alert">
                      {error}
                    </p>
                  )}
                </div>
              ) : null;
            },
          },
        },
        {
          key: 'note',
          label: 'Note',
          optional: true,
          field: {
            kind: 'custom',
            render: (value, onChange) => <Input label="What Should It Know? (Optional)" type="multiline" rows={2} placeholder={`e.g. ${eg}`} value={value} onValueChange={onChange} />,
          },
        },
      ]}
      values={{ kind: before?.kind ?? '', reasons: before?.reasons.join('|') ?? '', note: before?.note ?? '' }}
      submitLabel="Send Feedback"
      onSave={(v) => {
        const kind = v.kind === 'off' ? 'off' : 'good';
        setProjectState(p.id, (s) => ({ ...s, agentFeedback: { ...s.agentFeedback, [target]: { kind, reasons: kind === 'off' ? read(v.reasons) : [], note: v.note || undefined } } }));
        onDone('Thanks. Your agent will use this to do better.');
      }}
      onCancel={onCancel}
    />
  );
}
