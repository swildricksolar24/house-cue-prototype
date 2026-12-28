import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { listJoin, plural } from '../../format';
import { FormDialog } from '../../shells/EditDialog';
import '../../standing/standing.css';
import { LinksField, linksOf } from './_job-fields';
import { setProjectState, type Project } from './_project-data';
import { AttachmentsEditor, attachmentsValue, readAttachments } from './_task-attachments';
import { linkChoices } from './_task-link-picker';
import { writeLinks } from './_task-smart';
import { linkKey, useLinkables, type TaskAttachment, type TaskLink } from './_tasks';

/**
 * Review change (what your agent says about a request): telling it how it did, so it does better: helpful or not, what was
 * off (needed when it wasn't) and anything it should know. On Agent's Read on the Job, What Could Raise the Price and its
 * take on each quote, each with its own. Kept with the request; you can change it.
 * Review change (show it what's right): with files, photos and web links, and anything on HouseCue (an appliance, a document,
 * a past project), so it can see its mistake.
 */
/** What the feedback is on: 'job', 'raise', or a take by the pro's name ('take:Roadrunner Rooter') */
export type FeedbackOn = 'job' | 'raise' | 'watch' | `change:${string}` | `take:${string}`;
export type AgentFeedback = { kind: 'good' | 'off'; reasons: string[]; note?: string; /** What you gave it to go on: files, photos and web links */ files?: TaskAttachment[]; /** and what you pointed to on HouseCue */ links?: TaskLink[] };

/** "2 files, a web link and your Water Heater" */
function gave({ files = [], links = [] }: Pick<AgentFeedback, 'files' | 'links'>): string {
  const web = files.filter((f) => f.kind === 'link').length;
  const photos = files.filter((f) => f.kind === 'image').length;
  const docs = files.length - web - photos;
  return listJoin([
    ...(photos ? [plural(photos, 'photo')] : []),
    ...(docs ? [plural(docs, 'file')] : []),
    ...(web ? [plural(web, 'web link')] : []),
    ...(links.length > 2 ? [`${links.length} things on HouseCue`] : links.map((l) => `“${l.title}”`)),
  ]);
}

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
      {(told || on === 'job') && <span className="hc-small hc-muted">{told ? `You said ${told.kind === 'good' ? 'this was helpful' : `it wasn’t quite right (${told.reasons.join(', ')})`}${gave(told) && `, and gave it ${gave(told)}`}. Thanks.` : 'Was this right? Tell your agent, so it does better.'}</span>}
    </div>
  );
}

export function AgentFeedbackDialog({ p, on: target, onDone, onCancel }: { p: Project; on: FeedbackOn; onDone: (message: string) => void; onCancel: () => void }) {
  const before = p.mine.agentFeedback?.[target];
  const { ask, off, eg } = about(target);
  const [choosing, setChoosing] = useState(false);
  // What you just opened or added comes into view, not left under the buttons
  const [moved, setMoved] = useState<{ to: 'files' | 'records' } | null>(null);
  const files = useRef<HTMLDivElement>(null);
  const records = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (moved) (moved.to === 'files' ? files : records).current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [moved]);
  const options = linkChoices(useLinkables(), before?.links);
  return (
    <FormDialog
      title="Help Your Agent Improve"
      width="wide"
      description="Only your agent sees this. It uses it now and next time."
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
                {/* Side by side, so adding files and links shows without scrolling on a laptop */}
                <div className="hc-feedback hc-feedback--pair" role="radiogroup" aria-label={ask}>
                  <OptionCard title="Helpful" description="It told me what I needed." selected={value === 'good'} onClick={() => onChange('good')} />
                  <OptionCard title="Not Quite Right" description="Something was wrong or missing." selected={value === 'off'} onClick={() => onChange('off')} />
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
            render: (value, onChange) => <Input className="hc-feedback-note" label="What Should It Know? (Optional)" type="multiline" rows={2} placeholder={`e.g. ${eg}`} value={value} onValueChange={onChange} />,
          },
        },
        // Review change (show it what's right): right under the note, so it's seen without scrolling
        {
          key: 'files',
          label: 'Files, Photos and Web Links',
          optional: true,
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <div ref={files} className="hc-feedback--proof" role="group" aria-label="Files, photos and web links that show what’s right">
                <AttachmentsEditor label={null} link="Add Web Link" extra={<Button variant="secondary" size="small" leadingIcon="house" aria-expanded={choosing} onClick={() => (setChoosing(true), setMoved({ to: 'records' }))}>From HouseCue</Button>} value={readAttachments(value)} onChange={(list) => (onChange(attachmentsValue(list)), setMoved({ to: 'files' }))} />
              </div>
            ),
          },
        },
        {
          key: 'links',
          label: 'Something on HouseCue',
          optional: true,
          field: { kind: 'custom', render: (value, onChange, v) => (
              <div ref={records} className="hc-feedback--records">
                <LinksField label="From HouseCue" open={choosing} onOpenChange={setChoosing} value={value} onChange={onChange} options={options} words={v.note ?? ''} />
              </div>
            ),
          },
        },
      ]}
      values={{ kind: before?.kind ?? '', reasons: before?.reasons.join('|') ?? '', note: before?.note ?? '', files: before?.files?.length ? attachmentsValue(before.files) : '', links: writeLinks((before?.links ?? []).map(linkKey)) }}
      submitLabel="Send Feedback"
      onSave={(v) => {
        const kind = v.kind === 'off' ? 'off' : 'good';
        const proof = { files: readAttachments(v.files), links: linksOf(v.links, options) };
        setProjectState(p.id, (s) => ({ ...s, agentFeedback: { ...s.agentFeedback, [target]: { kind, reasons: kind === 'off' ? read(v.reasons) : [], note: v.note || undefined, ...proof } } }));
        onDone(gave(proof) ? `Thanks. Your agent will use this and what you gave it: ${gave(proof)}.` : 'Thanks. Your agent will use this to do better.');
      }}
      onCancel={onCancel}
    />
  );
}
