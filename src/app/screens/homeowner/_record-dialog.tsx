import type { ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { vendors } from '../../data/sample';
import { useNavigate } from 'react-router-dom';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { openProChat } from '../../messages/dockStore';
import type { OwnerJob } from '../../prototype/ownerJobs';
import { FormDialog } from '../../shells/EditDialog';
import { Section } from './_add-warranty-dialog';
import { itemDetails, type HistoryKind, type ItemHistory } from './_item-details';
import { savedJobNow } from './_project-data';
import { getProjectState } from './_project-state';
import { ownerJobHref, quotesDueText, requestHomeTimes, shortIso } from './_owner-jobs';
import { findPlanTask } from './_saved-tasks';
import './_add-warranty-dialog.css';

/**
 * Review change: every row on an Upcoming or History tab (a room's, C64, and an appliance's pop-up, C23) opens this
 * pop-up with what's known about it, so you can see more without leaving the page:
 * - an open project: its status, what it's for, when, the pro and what's happening; Open Project goes to its page
 * - upkeep (a plan task or a room's material upkeep): when it's due, DIY or Pro, the time, cost, part, steps and safety;
 *   Open Task goes to the task page (C12), where Do it myself and Hire a pro are
 * - a booked visit that isn't a plan task: what it's for and when
 * - something done (History): what, when, who did it, the cost and the note; from a room, Open Appliance shows the
 *   appliance it was done on
 * The first pass of the idea; projects get more of their own later. Not a screen.
 */
export type RecordView =
  | { kind: 'project'; job: OwnerJob; for: string }
  | { kind: 'task'; title: string; when: string; tag: string; for: string; taskId?: string; search?: string }
  | { kind: 'history'; entry: ItemHistory; for: string; itemId?: string };

const HISTORY_TONE: Record<HistoryKind, StatusTone> = { Project: 'info', Task: 'success', 'Check-up': 'neutral' };

function rows(list: [string, ReactNode][], wide: string[] = []) {
  return (
    <dl className="hc-warranty-details">
      {list.map(([k, v]) => (
        <div key={k} className={`hc-warranty-details__row${wide.includes(k) ? ' hc-warranty-details__row--wide' : ''}`}>
          <dt className="hc-small hc-muted">{k}</dt>
          <dd className="hc-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const notAdded = (v?: string) => v || <span className="hc-muted">Not added</span>;

/** How soon and when quotes are due, as New project asks them (C13: the urgency and quoteWindow indexes) */
const URGENCY = ['This week', 'Today', 'Within 2 weeks'];
const shortDay = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** A row of buttons for the pop-up's next steps (the footer holds the main one) */
function Actions({ children }: { children: ReactNode }) {
  return <div className="hc-record-actions">{children}</div>;
}

/**
 * Review change: an open project's pop-up, built out (first pass): where it is (a timeline from started to signed off),
 * its details (what it's for, how soon, when quotes are due, when you're home, the plan task it came from), what's
 * happening (the description and what was attached), the pro once booked (rating, reviews, in network) and how payment
 * works; Message Pro or Ask Agent at the bottom, Open Project in the footer.
 */
function ProjectView({ job: j, for: forWhat, onClose, onOpenAppliance }: { job: OwnerJob; for: string; onClose: () => void; onOpenAppliance?: () => void }) {
  const navigate = useNavigate();
  const flow = useFlow();
  const pro = j.proId ? vendors.find((v) => v.id === j.proId) : undefined;
  const fromTask = j.task ? findPlanTask(j.task) : undefined;
  const now = savedJobNow(j);
  const stageIndex = { draft: 0, finding: 1, booked: 3 }[j.stage];
  const step = (i: number): TimelineStepState => (i < stageIndex ? 'done' : i === stageIndex ? 'current' : 'upcoming');
  const when = j.stage === 'booked' && now.visit ? now.visit : j.needBy ? `Finish by ${shortIso(j.needBy)}` : 'No date yet';
  const attachments = [
    ...(j.photos ?? []).map((p) => ({ key: p.name, label: `Photo · ${p.name}` })),
    ...(j.video ? [{ key: 'video', label: `Video${j.video.seconds ? ` · ${j.video.seconds}s` : ''}` }] : []),
    ...(j.sound ? [{ key: 'sound', label: `Sound · ${j.sound.seconds}s` }] : []),
  ];
  return (
    <FormDialog
      title={j.title}
      titleAside={<StatusPill label={now.status} tone={now.tone} />}
      width="wide"
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel={j.stage === 'draft' ? 'Finish Draft' : j.stage === 'finding' ? 'Open Quote' : 'Open Project'}
      cancelLabel="Close"
      extraAction={j.stage === 'booked' && !(j.outside && getProjectState(j.id).network !== 'in') ? { label: 'Message Pro', variant: 'secondary', onClick: () => (j.proName && openProChat(j.proName) ? onClose() : flow.go('C19')) } : undefined}
      onSave={() => navigate(ownerJobHref(j, 'jobs'))}
      onCancel={onClose}
    >
      <div className="hc-warranty-form">
        <Section id="hc-record-progress" title="Where It Stands">
          <ol className="hc-record-timeline">
            {j.added ? (
              // Added with a vendor you'd picked: no quotes behind it
              <TimelineStep state="done" title="You added the project" meta={[j.proName, shortDay(j.updated)].filter(Boolean).join(' · ')} />
            ) : (
              <>
            <TimelineStep state={step(0)} title={j.stage === 'draft' ? 'Draft saved' : 'Quotes requested'} meta={j.stage === 'draft' ? 'Not sent to pros yet' : `Updated ${shortDay(j.updated)}`} />
            <TimelineStep state={step(1)} title="Your agent finds pros" meta={j.stage === 'booked' ? 'Quotes in' : `Quotes due ${quotesDueText(j) ?? 'soon'}`} />
            <TimelineStep state={step(2)} title="Choose a vendor" meta={pro ? `Booked ${pro.name}` : 'Compare price, rating and timing'} />
              </>
            )}
            <TimelineStep state={step(3)} title="Visit" meta={j.stage === 'booked' && now.visit ? now.visit : j.needBy ? `Finish by ${shortIso(j.needBy)}` : j.added ? 'Not set yet' : 'Once booked'} />
            <TimelineStep state="upcoming" title="Work done and signed off" meta={j.outside && !getProjectState(j.id).protect ? 'You pay them directly' : 'Payment is released when you sign off'} />
          </ol>
        </Section>
        <Section id="hc-record-project" title={j.stage === 'booked' ? 'Project Details' : 'Request Details'}>
          {rows([
            // Review change: the appliance it's for opens its pop-up (the footer already has Ask Agent / Message Pro)
            [
              'For',
              onOpenAppliance ? (
                <Button variant="link" size="small" onClick={onOpenAppliance}>
                  {forWhat}
                </Button>
              ) : (
                forWhat
              ),
            ],
            ...(j.room ? ([['Room', j.room]] as [string, ReactNode][]) : []),
            [j.stage === 'booked' ? 'Visit' : 'When', when],
            ...(!j.added ? ([['How Soon', URGENCY[j.urgency] ?? 'This week']] as [string, ReactNode][]) : []),
            ...(j.stage !== 'booked' ? ([['Quotes Due', cap(quotesDueText(j) ?? 'soon')]] as [string, ReactNode][]) : []),
            ['When You’re Home', requestHomeTimes(j).join(' · ') || notAdded()],
            ...(fromTask ? ([['From Your Plan', fromTask.title]] as [string, ReactNode][]) : []),
          ])}
        </Section>
        <Section id="hc-record-happening" title="What’s Happening">
          <p className="hc-medium">{j.description || <span className="hc-muted">No description yet.</span>}</p>
          {attachments.length > 0 && (
            <ChipGroup aria-label="Attached">
              {attachments.map((a) => (
                <Chip key={a.key} size="small">
                  {a.label}
                </Chip>
              ))}
            </ChipGroup>
          )}
        </Section>
        <Section id="hc-record-pro" title="Pro">
          {pro ? (
            rows([
              ['Name', pro.name],
              ['Trade', pro.trade],
              ['Rating', `★ ${pro.rating} · ${pro.reviews} reviews`],
              ['Network', pro.inNetwork ? 'In network: vetted and covered by the HouseCue guarantee' : 'Out of network'],
            ])
          ) : j.proName ? (
            rows([['Name', j.proName]])
          ) : (
            <p className="hc-medium hc-muted">
              {j.stage === 'draft' ? 'No pros yet. Finish the draft and your agent asks pros for quotes.' : 'Your agent is asking pros near you. Quotes show up on its page to compare.'}
            </p>
          )}
        </Section>
        <Section id="hc-record-payment" title="Payment">
          <p className="hc-medium">
            {j.outside && !getProjectState(j.id).protect
              ? `You pay ${j.proName} directly. HouseCue doesn’t hold this payment.`
              : j.stage === 'booked'
              ? 'Your payment is held by HouseCue and released to the pro only after you sign off on the work.'
              : 'Nothing is charged until you book. When you do, HouseCue holds the payment until you sign off.'}
          </p>
        </Section>
      </div>
    </FormDialog>
  );
}

/**
 * Review change: a finished project's pop-up (History), built out (first pass): what was done, who did it and what it
 * cost, the appliance's paperwork for it (its invoice or receipt: the documents from that pro or that day), and next
 * steps (Hire Again, Report an Issue)
 */
function PastProjectView({ record, onClose, onOpenAppliance }: { record: Extract<RecordView, { kind: 'history' }>; onClose: () => void; onOpenAppliance?: () => void }) {
  const flow = useFlow();
  const h = record.entry;
  const docs = (record.itemId ? itemDetails[record.itemId]?.documents ?? [] : []).filter((d) => d.meta.includes(h.date) || (h.by !== 'You' && d.meta.includes(h.by)));
  return (
    <FormDialog
      title={h.title}
      titleAside={<StatusPill label="Done" tone="success" />}
      width="wide"
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel="Done"
      cancelLabel={null}
      extraAction={onOpenAppliance ? { label: 'Open Appliance', variant: 'secondary', onClick: onOpenAppliance } : undefined}
      onSave={onClose}
      onCancel={onClose}
    >
      <div className="hc-warranty-form">
        <Section id="hc-record-summary" title="Project Summary">
          {rows(
            [
              ['For', record.for],
              ['Done On', h.date],
              ['Pro', h.by],
              ['Cost', h.cost ?? 'No cost'],
              ['Notes', notAdded(h.note)],
            ],
            ['Notes'],
          )}
        </Section>
        <Section id="hc-record-paperwork" title="Paperwork">
          {docs.length ? (
            <ul className="hc-record-docs">
              {docs.map((d) => (
                <li key={d.title}>
                  <Icon name="document" size={20} />
                  <span className="hc-medium">{d.title}</span>
                  <span className="hc-small hc-muted">{d.meta}</span>
                  <StatusPill label={d.tag} tone={d.tone} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="hc-medium hc-muted">No invoice or receipt saved for this project. Add one on the appliance’s Documents tab.</p>
          )}
        </Section>
        <Section id="hc-record-next" title="Next Steps">
          <Actions>
            <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => flow.go('C13', '?from=jobs')}>
              Hire Again
            </Button>
            <Button variant="secondary" size="small" leadingIcon="caution" onClick={() => flow.go('C31')}>
              Report an Issue
            </Button>
          </Actions>
        </Section>
      </div>
    </FormDialog>
  );
}

export function RecordDialog({ record, onClose, onOpenAppliance }: { record: RecordView; onClose: () => void; onOpenAppliance?: () => void }) {
  const flow = useFlow();

  if (record.kind === 'project') return <ProjectView job={record.job} for={record.for} onClose={onClose} onOpenAppliance={onOpenAppliance} />;
  if (record.kind === 'history' && record.entry.kind === 'Project') return <PastProjectView record={record} onClose={onClose} onOpenAppliance={onOpenAppliance} />;

  if (record.kind === 'history') {
    const h = record.entry;
    return (
      <FormDialog
        title={h.title}
        titleAside={<StatusPill label={h.kind} tone={HISTORY_TONE[h.kind]} />}
        width="wide"
        fields={[]}
        values={{}}
        countsAsEdit={false}
        submitLabel="Done"
        cancelLabel={null}
        extraAction={onOpenAppliance ? { label: 'Open Appliance', variant: 'secondary', onClick: onOpenAppliance } : undefined}
        onSave={onClose}
        onCancel={onClose}
      >
        <div className="hc-warranty-form">
          <Section id="hc-record-done" title="What Was Done">
            {rows(
              [
                ['Type', h.kind],
                ['Date', h.date],
                ['Done By', h.by],
                ['Cost', h.cost ?? 'No cost'],
                ['For', record.for],
                ['Notes', notAdded(h.note)],
              ],
              ['Notes'],
            )}
          </Section>
        </div>
      </FormDialog>
    );
  }

  // Upkeep: the task's details when it's a plan task (or a room's material upkeep); a booked visit has only its basics
  const t = record.taskId ? findPlanTask(record.taskId) : undefined;
  const overdue = record.tag === 'Overdue' || !!t?.overdue;
  const open = () => flow.go('C12', `?task=${record.taskId}${record.search ?? ''}`);
  return (
    <FormDialog
      title={record.title}
      titleAside={<StatusPill label={record.tag} tone={overdue ? 'danger' : 'info'} />}
      width="wide"
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel={t ? 'Open Task' : 'Done'}
      cancelLabel={t ? 'Close' : null}
      extraAction={onOpenAppliance ? { label: 'Open Appliance', variant: 'secondary', onClick: onOpenAppliance } : undefined}
      onSave={() => (t ? open() : onClose())}
      onCancel={onClose}
    >
      <div className="hc-warranty-form">
        {t ? (
          <>
            <Section id="hc-record-task" title="Task Details">
              {rows([
                ['Type', t.kind],
                ['For', record.for],
                ['Due', t.due],
                ['Time', t.time],
                ['Cost', t.cost],
                ...(t.part ? ([['Part', `${t.part.name} · ${t.part.price}`]] as [string, ReactNode][]) : []),
              ])}
            </Section>
            <Section id="hc-record-steps" title="Steps">
              <ol className="hc-medium hc-record-steps">
                {t.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </Section>
            <Section id="hc-record-safety" title="Safety">
              <p className="hc-medium">{t.safety}</p>
            </Section>
          </>
        ) : (
          <Section id="hc-record-visit" title="Details">
            {rows([
              ['For', record.for],
              ['When', record.when],
              ['Type', record.tag],
            ])}
          </Section>
        )}
      </div>
    </FormDialog>
  );
}
