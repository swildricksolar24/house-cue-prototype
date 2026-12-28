import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ActionCard } from '../../../components/ActionCard/ActionCard';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ListRow } from '../../../components/ListRow/ListRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { portfolioTasks } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { useRepairAnswers } from '../../prototype/tenantConfirmations';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { useNewUser } from '../../prototype/newUser';
import type { ScreenProps } from '../registry';
import { AskTenantDialog } from './_ask-tenant-dialog';
import { DeclineDialog } from './_decline-dialog';
import { GetQuotesDialog } from './_get-quotes-dialog';
import { KnownVendorDialog } from './_known-vendor-dialog';
import { openConvoDock } from '../../messages/dockStore';
import { jobPlaceLabel } from '../../messages/rentalSample';
import { convosForJob, convoState, getConvo, messagesOf, reopenConversation, replyLater, sendMessage, timeLabel, useMessagesChanged } from '../../messages/store';
import { currentViewer, landlordTenantConvo, messagePro, rentersAt } from '../../messages/viewer';
import { screenPath } from '../../prototype/journeys';
import { OTHER_JOBS, reports, SECTIONS, STAGES, URGENCY, type Report, type Section, type Stage } from './_jobs';
import { plural } from '../../format';
import './C86-approval-queue.css';

/**
 * Review change: report tags are coloured by how urgent the issue is. Urgent (red): a safety risk, act now (the
 * sparking outlet). Soon (amber): something stopped working, fix within days (the dishwasher). Routine (blue): no
 * risk, fix when convenient (the slow P-trap leak, "not urgent" in the agent's triage).
 */

/** "Clara Clayton · Unit A" → "Clara Clayton" */
const tenantName = (tenant: string) => tenant.split(' · ')[0];

/** One row of the web jobs table (a tenant report or a maintenance task) and what its details show */
type JobRow = {
  id: string;
  property: string;
  /** The tag's text: the report or task */
  label: string;
  tag: { tone: StatusTone; title: string };
  estimate: string;
  /** Waiting (reports) or due date (maintenance) */
  when: string;
  facts: [string, string][];
  actions: ReactNode;
  /** Review change: the job's status (and so its section) */
  stage: Stage;
  /** Who Ask the tenant writes to, e.g. "Clara Clayton · Unit A" */
  tenant: string;
};

/** "26 h" → 26 (hours the report has been waiting) */
const waitingHours = (r: Report) => parseFloat(r.waiting) || 0;
/** Review change: the job waiting longest, which the queue lists first and opens on landing */
const longestWaiting = (list: Report[]) => [...list].sort((a, b) => waitingHours(b) - waitingHours(a))[0];

/** C86 Approval queue — Figma mobile 272:32136, web 272:33084; states 263:4890/4949/5014 (mobile), 263:5082/5219/5368 (web) */
export default function ApprovalQueue(_: ScreenProps) {
  return <JobsBoard />;
}

/**
 * Review change: the Jobs page's sections and job rows, with everything they do (open a job's details, its actions,
 * the Ask / Approve / Get quotes / Decline dialogs, conversations, the confirmation banner). The Jobs page shows it for
 * every property; a property's page shows it `embedded` for that property only (`match` picks the jobs by their
 * Property cell), without the page around it and without empty sections.
 */
export function JobsBoard({
  match,
  embedded = false,
  placeLabel,
}: {
  match?: (property: string) => boolean;
  embedded?: boolean;
  /** Review change: on a property's page the first column shows the unit ("Unit A") instead of the address */
  placeLabel?: { header: string; cell: (property: string) => string };
}) {
  const { device, screenState: rawState } = usePrototype();
  // Review change: the new landlord (prototype/newUser.ts) has no tenant reports or jobs yet: the empty state
  const fresh = useNewUser() === 'landlord';
  const screenState = fresh && rawState === 'default' ? 'empty' : rawState;
  const flow = useFlow();
  const navigate = useNavigate();
  /**
   * Review change: every job's status (tenant reports start Needs approval, Sam's fan report Waiting on tenant,
   * maintenance Planned, the other jobs as listed), and a short "when" line that changes with it
   */
  const [stages, setStages] = useState<Record<string, Stage>>(() => ({
    ...Object.fromEntries(reports.map((r) => [r.id, r.id === 'fan' ? 'waiting-tenant' : 'approval'])),
    ...Object.fromEntries(portfolioTasks.map((t) => [t.id, 'planned'])),
    ...Object.fromEntries(OTHER_JOBS.map((j) => [j.id, j.stage])),
  }));
  /**
   * Review change: the Jobs page lists one job per status (the first of each, in list order: tenant reports, maintenance,
   * other jobs), picked once when the page opens, so a job moved by its buttons stays listed. A property's Jobs tab
   * (match) lists all of that property's jobs.
   */
  const [onePerStatus] = useState(() => {
    const seen = new Set<Stage>();
    const ids = new Set<string>();
    for (const [id, stage] of Object.entries(stages)) {
      if (seen.has(stage)) continue;
      seen.add(stage);
      ids.add(id);
    }
    return ids;
  });
  /** Upkeep tasks marked done: off the list (not a closed project) */
  const [finished, setFinished] = useState<string[]>([]);
  const [whenNotes, setWhenNotes] = useState<Record<string, string>>({ fan: 'Asked 1 day ago' });
  // Review change: tenants' answers when a job is at Awaiting sign-off (Confirm it's fixed on their side)
  const answers = useRepairAnswers();
  const move = (id: string, stage: Stage, when?: string) => {
    setStages((s) => ({ ...s, [id]: stage }));
    if (when) setWhenNotes((w) => ({ ...w, [id]: when }));
  };
  // approving = the report whose Approve a known vendor dialog is open
  const [approving, setApproving] = useState<Report | null>(null);
  /** Review change: the report whose Approve & get quotes dialog is open */
  const [quoting, setQuoting] = useState<Report | null>(null);
  /** Review change: the report whose Decline confirmation is open */
  const [declining, setDeclining] = useState<Report | null>(null);
  // Mobile: the card on top is the job waiting longest
  const [selectedId, setSelectedId] = useState(() => longestWaiting(reports)?.id ?? 'sink');
  const [params] = useSearchParams();
  /**
   * Web accordion: the job whose details are open. Review changes: on landing every job is closed (the longest-waiting
   * job is still listed first); a task from the Portfolio's Upcoming maintenance card (?job=<task id>) opens that task
   */
  const [expandedId, setExpandedId] = useState<string | null>(() => params.get('job'));
  /** Review change: Ask the tenant dialog (who, about what, the drafted message) */
  const [asking, setAsking] = useState<{ id: string; property: string; tenant: string; title: string; draft: string } | null>(null);
  /**
   * Review change: a job's messages with its tenant are the ones in Messages (messages/store.ts): one conversation about
   * the job in the chat with each tenant there (the whole building's, for its upkeep). Ask the tenant starts it; it opens
   * docked on this page.
   */
  useMessagesChanged();
  const viewer = currentViewer();
  const convosOn = (id: string) => convosForJob(id, viewer, 'rental');
  const messagesOn = (id: string) => convosOn(id).flatMap((c) => messagesOf(c.chatId, viewer).filter((m) => m.convoId === c.id && m.from !== 'system'));
  const openConversation = (id: string, title: string) => {
    const convos = convosOn(id);
    if (convos.length === 1) openConvoDock(convos[0].chatId, convos[0].id);
    // Several tenants were asked: Messages, with just their chats
    else if (convos.length) navigate(`${screenPath('C19', 'landlord')}?q=${encodeURIComponent(title)}`);
  };
  /** Sends a message about a job to its tenant (or each of them); returns who, as the banner names them */
  const send = (id: string, property: string, tenant: string, title: string, message: string, wantsReply = true) => {
    for (const renter of rentersAt(viewer, property)) {
      const { chatId, convoId } = landlordTenantConvo(viewer, renter, { job: { id, title } });
      if (!convoState(getConvo(convoId)!).active) reopenConversation(convoId, 'question', '', viewer);
      sendMessage(chatId, convoId, viewer, message);
      if (wantsReply) replyLater(chatId, convoId, renter.id);
    }
    return /^Units?\b/.test(tenant) ? 'the tenants' : tenantName(tenant);
  };
  const askPro = (id: string, title: string, property: string) => {
    const pro = OTHER_JOBS.find((j) => j.id === id)?.facts.find(([label]) => label === 'Pro')?.[1];
    if (pro) messagePro(viewer, pro, { id, title }, jobPlaceLabel(property));
    else note(`Message the pro: ${title}`, 'Your chat with them opens once they confirm the visit.');
  };
  // A tenant answered: a report waiting on them is back in Awaiting Approval, and a missed visit gets a new time
  const answered = [...reports, ...portfolioTasks, ...OTHER_JOBS].map((j) => [j.id, messagesOn(j.id).filter((m) => m.from !== viewer).length] as const);
  const answeredKey = answered.map(([id, n]) => `${id}:${n}`).join();
  const seen = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = Object.fromEntries(answered);
    if (!before) return;
    for (const [id, n] of answered) {
      if (n <= (before[id] ?? 0)) continue;
      setStages((s) => (s[id] === 'waiting-tenant' ? { ...s, [id]: 'approval' } : s[id] === 'needs-access' ? { ...s, [id]: 'scheduled' } : s));
      setWhenNotes((w) => ({ ...w, [id]: id === 'water-heater' ? 'Fri Nov 21, 1–3 PM' : 'Replied just now' }));
    }
    // answeredKey stands for `answered`, which is new each time
  }, [answeredKey]);
  /** Review change: the last confirmation shown above the table (message sent, task done, quotes requested) */
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);
  /** Review change: Closed starts collapsed */
  const [showClosed, setShowClosed] = useState(false);

  // Review change: longest waiting first ("26 h" before "4 h"), on web and mobile; only reports that need approval
  const open = reports.filter((r) => stages[r.id] === 'approval').sort((a, b) => waitingHours(b) - waitingHours(a));
  const tasks = portfolioTasks;

  // A task opened from the Portfolio card scrolls into view
  useEffect(() => {
    const job = params.get('job');
    if (job) document.getElementById(`hc-c86-row-${job}`)?.scrollIntoView({ block: 'center' });
  }, [params]);

  /**
   * Review change: the buttons in a job's details depend on its status. Each one moves the job to its next status (and
   * section) and confirms in the banner; prototype only, nothing is sent or charged.
   */
  const note = (title: string, body: string) => setNotice({ title, body });
  /**
   * Review change: when a job already has messages with the tenant, its "Ask the tenant" button becomes
   * "View conversation" and opens it instead of starting a new question
   */
  const askOrView = (id: string, property: string, tenant: string, title: string, draft: string) =>
    convosOn(id).length > 0 ? (
      <Button size="small" variant="secondary" onClick={() => openConversation(id, title)}>
        View conversation
      </Button>
    ) : (
      <Button size="small" variant="secondary" onClick={() => setAsking({ id, property, tenant, title, draft })}>
        Ask the tenant
      </Button>
    );
  const stageActions = (id: string, title: string, property: string, tenant: string, askDraft?: string, isReport = false): ReactNode => {
    const who = tenantName(tenant);
    const ask = askDraft ? askOrView(id, property, tenant, title, askDraft) : null;
    const end = (...children: ReactNode[]) => (
      <div className="hc-c86-details__group hc-c86-details__group--end">
        {children.map((c, i) => (
          <Fragment key={i}>{c}</Fragment>
        ))}
      </div>
    );
    switch (stages[id]) {
      case 'quotes-ready':
        return end(
          <Button key="more" size="small" variant="secondary" onClick={() => { move(id, 'quoting', 'Quotes due in 48 h'); note(`Asking for more quotes: ${title}`, `Your agent is asking 2 more pros near ${property}.`); }}>
            Ask for more quotes
          </Button>,
          <Button key="book" size="small" onClick={() => { move(id, 'scheduled', 'Fri Nov 21, 9–11 AM'); note(`Booked: Desert Roof Co. for ${title}`, `${property} · $420 · Fri Nov 21, 9–11 AM. The tenant gets a text with the visit time.`); }}>
            Book Desert Roof Co. · $420
          </Button>,
        );
      case 'sign-off':
        return (
          <>
            <Button size="small" variant="secondary" onClick={() => { move(id, 'disputed', 'Disputed today'); note(`Problem reported: ${title}`, `${property}. The $165 payment is frozen while you and the pro sort it out.`); }}>
              Report a problem
            </Button>
            {end(
              <Button key="ok" size="small" onClick={() => { move(id, 'done', 'Paid today'); note(`Signed off: ${title}`, `${property}. $165 released to Sonoran Plumbing Co.`); }}>
                Confirm done
              </Button>,
            )}
          </>
        );
      case 'needs-access':
        return end(
          ask,
          <Button key="resched" size="small" onClick={() => { move(id, 'scheduled', 'Fri Nov 21, 1–3 PM'); note(`Rescheduled: ${title}`, `${property} · Fri Nov 21, 1–3 PM. ${who} gets a text with the new time.`); }}>
            Reschedule
          </Button>,
        );
      case 'waiting-tenant':
        return end(
          <Button key="nudge" size="small" variant="secondary" onClick={() => { send(id, property, tenant, title, 'Just checking in, when you have a second: does it buzz on low speed too?'); note(`Nudge sent to ${who}`, 'Their reply shows in this project’s conversation; the project moves back to Awaiting Approval.'); }}>
            Nudge
          </Button>,
        );
      case 'quoting':
        return end(
          <Button key="cancel" size="small" variant="secondary" onClick={() => { move(id, 'declined', 'Cancelled today'); note(`Quote request cancelled: ${title}`, `${property}. The pros are told you no longer need quotes.`); }}>
            Cancel request
          </Button>,
        );
      case 'scheduled':
        return end(
          <Button key="msg" size="small" variant="secondary" onClick={() => askPro(id, title, property)}>
            Message pro
          </Button>,
          <Button key="resched" size="small" variant="secondary" onClick={() => note(`Asked for new times: ${title}`, 'The pro will offer other visit windows; the tenant is told once one is picked.')}>
            Reschedule
          </Button>,
        );
      case 'in-progress':
        return end(
          <Button key="msg" size="small" variant="secondary" onClick={() => askPro(id, title, property)}>
            Message pro
          </Button>,
          <Button key="track" size="small" variant="secondary" onClick={() => note(`Live tracker: ${title}`, 'Arrived 9:41 AM · work started 9:50 AM · no parts needed so far.')}>
            View live tracker
          </Button>,
        );
      case 'done':
        return end(
          <Button key="rcpt" size="small" variant="secondary" onClick={() => note(`Receipt: ${title}`, `${property}. Saved to the property’s documents.`)}>
            View receipt
          </Button>,
        );
      case 'disputed':
        return end(
          <Button key="disp" size="small" variant="secondary" onClick={() => note(`Dispute: ${title}`, 'Open with the pro. HouseCue support replies within 1 business day; the payment stays frozen until it’s settled.')}>
            View dispute
          </Button>,
        );
      case 'declined':
        return isReport
          ? end(
              <Button key="reopen" size="small" variant="secondary" onClick={() => { move(id, 'approval'); note(`Reopened: ${title}`, 'It’s back in Awaiting Approval.'); }}>
                Reopen
              </Button>,
            )
          : null;
      case 'planned':
      case 'overdue':
        return end(
          ask,
          <Button key="pro" size="small" variant="secondary" onClick={() => { move(id, 'quoting', 'Quotes due in 48 h'); note(`Getting quotes: ${title}`, `It’s with your projects now. Your agent is asking pros near ${property}, and quotes show here as they come in.`); }}>
            Hire a pro
          </Button>,
          <Button key="done" size="small" onClick={() => { setFinished((list) => [...list, id]); note(`Marked done: ${title}`, `${property}. Logged on the property.`); }}>
            Mark done
          </Button>,
        );
      default:
        return null;
    }
  };

  /** The Needs approval buttons (unchanged): Decline on the left; Ask the tenant, Approve a known vendor, Approve & get quotes */
  const approvalActions = (r: Report) => (
    <>
      <Button size="small" variant="destructive" onClick={() => setDeclining(r)}>
        Decline
      </Button>
      <div className="hc-c86-details__group hc-c86-details__group--end">
        {askOrView(r.id, r.property, r.tenant, r.title, r.askDraft)}
        <Button size="small" variant="secondary" onClick={() => setApproving(r)}>
          Approve a known vendor
        </Button>
        <Button size="small" onClick={() => setQuoting(r)}>
          Approve &amp; get quotes
        </Button>
      </div>
    </>
  );

  /** Review change: every job on the portfolio as a row: tenant reports, planned maintenance and the other jobs */
  const jobRows: JobRow[] = [
    ...reports.map<JobRow>((r) => ({
      id: r.id,
      property: r.property,
      label: r.title,
      tag: { tone: URGENCY[r.urgency].tone, title: URGENCY[r.urgency].label },
      stage: stages[r.id],
      estimate: r.estimate,
      when: stages[r.id] === 'approval' ? r.waiting : (whenNotes[r.id] ?? r.waiting),
      tenant: r.tenant,
      facts: [
        ['Tenant', r.tenant],
        ['Urgency', URGENCY[r.urgency].label],
        ['Agent triage', r.triage],
        ['Estimate', r.estimateDetail],
        ['Photos', r.photos],
        ['Damage flag', 'None'],
      ],
      actions: stages[r.id] === 'approval' ? approvalActions(r) : stageActions(r.id, r.title, r.property, r.tenant, r.askDraft, true),
    })),
    ...tasks.map<JobRow>((t) => ({
      id: t.id,
      property: t.property,
      label: t.title,
      tag: { tone: 'neutral', title: 'Upkeep task' },
      stage: stages[t.id],
      estimate: t.cost,
      when: whenNotes[t.id] ?? t.due,
      tenant: t.tenant,
      facts: [
        ['Type', 'Upkeep task'],
        ['Units', t.units],
        ['Due', t.due.replace(/^Due /, '')],
        ['Time', t.time],
        ['Cost', t.cost],
        ['Access', t.access],
      ],
      actions: stageActions(t.id, t.title, t.property, t.tenant, t.askDraft),
    })),
    ...OTHER_JOBS.map<JobRow>((j) => ({
      id: j.id,
      property: j.property,
      label: j.title,
      tag: { tone: 'neutral', title: STAGES[j.stage].label },
      stage: stages[j.id],
      estimate: j.cost,
      // Review change: the tenant's answer to "Is it fixed?" on their job page
      when: answers[j.id] ? (answers[j.id].result === 'fixed' ? 'Tenant confirmed today' : 'Tenant says not fixed') : whenNotes[j.id] ?? j.when,
      tenant: j.tenant,
      facts: answers[j.id]?.note ? [...j.facts, [answers[j.id].result === 'fixed' ? 'Tenant note' : 'Tenant says', answers[j.id].note] as [string, string]] : j.facts,
      actions: stageActions(
        j.id,
        j.title,
        j.property,
        j.tenant,
        j.id === 'water-heater' ? 'Hi Marvin, the plumber couldn’t get in today to relight the water heater. When can they come back?' : undefined,
      ),
    })),
  ];
  /** Rows in a section: by status order, then the reports waiting longest first */
  const rowsIn = (section: Section) =>
    jobRows
      .filter((r) => (match ? match(r.property) : onePerStatus.has(r.id)))
      .filter((r) => STAGES[r.stage].section === section && !finished.includes(r.id))
      .sort((a, b) => STAGES[a.stage].order - STAGES[b.stage].order || (parseFloat(b.when) || 0) - (parseFloat(a.when) || 0));
  const selected = open.find((r) => r.id === selectedId) ?? open[0] ?? reports[0];
  const decline = (id: string) => {
    move(id, 'declined', 'Declined today');
    const next = open.find((r) => r.id !== id);
    if (next) setSelectedId(next.id);
  };

  const stateBlock = () => {
    if (screenState === 'loading') {
      return (
        <div className="hc-c86-stack">
          {Array.from({ length: 3 }, (_, i) => (
            <SkeletonCard key={i} label="Loading approvals" />
          ))}
        </div>
      );
    }
    // Review change: on the web an empty Awaiting Approval shows its own line, so the other sections stay
    if (screenState === 'empty' || (device === 'mobile' && screenState === 'default' && open.length === 0)) {
      return (
        <StateBlock
          title="You’re all caught up"
          body="Tenant reports over your ceilings will appear here."
          actionLabel="Get started"
          onAction={() => flow.go('C79')}
        />
      );
    }
    if (screenState === 'error') {
      return (
        <StateBlock
          kind="error"
          title="Could not load approvals"
          body="Check your connection and try again. Your data is safe."
          actionLabel="Try again"
        />
      );
    }
    return null;
  };

  if (device === 'mobile' && !embedded) {
    return (
      // Review change: titled Jobs (was Approvals), with the Approval queue as the section under it
      <MobileShell header={{ title: 'Projects', showBack: false }} role="landlord" tab="jobs">
        <h2 className="hc-large-bold hc-c86-queue-title">Approval queue</h2>
        <p className="hc-medium hc-muted">{fresh ? 'No tenant reports yet' : '3 tenant reports over your ceilings · all properties'}</p>
        {stateBlock() ?? (
          <>
            {/* HC/Action Card always renders three buttons; Figma shows two, so the third (Reject) is hidden in CSS */}
            <ActionCard
              className="hc-c86-action"
              meta={selected.mobileMeta}
              title={selected.title}
              body={selected.mobileBody}
              approveLabel="Approve & get quotes"
              editLabel="Decline"
              onApprove={flow.goNext}
              onEdit={() => decline(selected.id)}
            />
            <div>
              {open
                .filter((r) => r.id !== selected.id)
                .map((r) => (
                  <button key={r.id} type="button" className="hc-c86-row" onClick={() => setSelectedId(r.id)}>
                    <ListRow title={r.mobileTitle} description={r.mobileDescription} icon="schedule" />
                  </button>
                ))}
            </div>
          </>
        )}
      </MobileShell>
    );
  }

  /**
   * One job table (rows and their details, an accordion), used by every section.
   * Review change: the table now uses the shared DataTable: search, sort by a column, a Filter menu (Property / Unit and
   * Status) and columns dragged into another order. Each column carries its width (its track in the row grid) and its
   * alignment, so both move with it. A job's details (the accordion) ride in the message icon's cell (DataTable has no row
   * under a row): on the job rows that cell lets its two parts join the row's grid, the icon in its column and the
   * details across the whole row under the job, so they still open right under it and add no column of their own.
   */
  const placeOf = (r: JobRow) => (placeLabel ? placeLabel.cell(r.property) : r.property);
  const jobColumns = (header: string, what: 'Project' | 'Task'): DataTableColumn<JobRow>[] => [
    { key: 'place', label: header, width: '140px', className: 'hc-c86-table__place', filter: true, value: placeOf, render: placeOf },
    // Review change: the job shows as a tag: reports coloured by urgency (URGENCY), maintenance neutral; hover names it
    {
      key: 'project',
      label: what,
      width: '172px',
      className: 'hc-c86-table__job',
      value: (r) => r.label,
      render: (r) => (
        <span title={r.tag.title}>
          <StatusPill label={r.label} tone={r.tag.tone} />
        </span>
      ),
    },
    // Review change: the job's status
    { key: 'status', label: 'Status', width: '122px', filter: true, value: (r) => STAGES[r.stage].label, render: (r) => <StatusPill label={STAGES[r.stage].label} tone={STAGES[r.stage].tone} /> },
    { key: 'when', label: 'When', width: '124px', className: 'hc-c86-table__when', value: (r) => r.when, render: (r) => r.when },
    // Review change: no View column; clicking the row (or Enter / Space) opens and closes its details. The message icon is
    // the last column, on the right, for jobs with a conversation
    {
      key: 'chat',
      label: '',
      fixed: true,
      width: '36px',
      className: 'hc-c86-table__chat-cell hc-c86-table__chat-cell--details',
      render: (r) => {
        const isOpen = r.id === expandedId;
        const thread = messagesOn(r.id);
        return (
          <>
            <span className="hc-c86-table__chat-slot">
              {thread.length > 0 && (
                <Button
                  size="tiny"
                  variant="secondary"
                  icon="chat"
                  className="hc-c86-table__chat"
                  aria-label={`Conversation with ${tenantName(r.tenant)} (${plural(thread.length, 'message')})`}
                  title="View conversation"
                  onClick={(e) => {
                    e.stopPropagation();
                    openConversation(r.id, r.label);
                  }}
                />
              )}
            </span>
            {/* Review change: the details are always rendered so View / Hide can animate them open and closed (height
                slides, content fades); while closed they're hidden from screen readers and can't be tabbed into. Clicks
                in them don't close the row. */}
            <div
              id={`hc-c86-details-${r.id}`}
              className={['hc-c86-details', isOpen && 'hc-c86-details--open'].filter(Boolean).join(' ')}
              aria-hidden={!isOpen}
              inert={!isOpen}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="hc-c86-details__clip">
                <div className="hc-c86-details__body">
                  {/* Review change: each detail is its own small card (label over value), three across */}
                  <dl className="hc-c86-details__facts">
                    {r.facts.map(([label, value], i) => (
                      <div key={`${label}-${i}`} className="hc-c86-fact">
                        <dt className="hc-small hc-muted">{label}</dt>
                        <dd className="hc-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {/* Review change: no View conversation button here (the row's message icon opens it); just how many
                      messages and who wrote last */}
                  {thread.length > 0 && (
                    <div className="hc-c86-thread">
                      <span className="hc-small hc-muted">
                        {plural(thread.length, 'message')} with {tenantName(r.tenant)}
                        {` · last ${timeLabel(Math.max(...thread.map((m) => m.at)))}`}
                      </span>
                    </div>
                  )}
                  <div className="hc-c86-details__actions">{r.actions}</div>
                </div>
              </div>
            </div>
          </>
        );
      },
    },
  ];
  const jobTable = (id: string, label: string, rows: JobRow[], what: 'Project' | 'Task' = 'Project') => (
    <DataTable<JobRow>
      id={id}
      label={label}
      rows={rows}
      rowKey={(r) => r.id}
      onRowClick={(r) => setExpandedId(r.id === expandedId ? null : r.id)}
      // Review change: the row says whether its details are open, and which details it opens (DataTable's rowProps)
      rowProps={(r) => ({ 'aria-expanded': r.id === expandedId, 'aria-controls': `hc-c86-details-${r.id}` })}
      rowClassName={(r) => ['hc-c86-table__row', 'hc-c86-table__row--link', r.id === expandedId && 'hc-c86-table__row--open'].filter(Boolean).join(' ')}
      searchText={(r) => [r.tag.title, r.tenant, r.estimate, ...r.facts.map(([, v]) => v)].join(' ')}
      wrapClassName="hc-c86-table"
      tableClassName="hc-c86-dt"
      columns={jobColumns(placeLabel?.header ?? 'Property', what)}
    />
  );

  const dialogs = (
    <>
          {asking && (
            <AskTenantDialog
              tenant={asking.tenant}
              report={asking.title}
              draft={asking.draft}
              onSend={(message) => {
                const name = send(asking.id, asking.property, asking.tenant, asking.title, message);
                // Review change: a report you asked about waits on the tenant (Active) until they reply
                if (stages[asking.id] === 'approval') move(asking.id, 'waiting-tenant', 'Asked just now');
                setNotice({ title: `Message sent to ${name}`, body: 'Their reply shows in this project’s conversation (the message icon on its row) and in Messages.' });
                setAsking(null);
              }}
              onCancel={() => setAsking(null)}
            />
          )}
          {/* Review change: Decline asks first; confirming takes the report off the queue */}
          {declining && (
            <DeclineDialog
              job={declining.title}
              property={declining.property}
              tenant={/^Units?\b/.test(declining.tenant) ? 'the tenant' : tenantName(declining.tenant).split(' ')[0]}
              onDecline={({ reason, tellTenant }) => {
                const r = declining;
                decline(r.id);
                // The tenant hears it in the project's conversation
                if (tellTenant) send(r.id, r.property, r.tenant, r.title, `I’m not able to approve “${r.title}”.${reason ? ` ${reason}.` : ''}`, false);
                setNotice({
                  title: `Declined: ${r.title}`,
                  body: `${r.property}${reason ? ` · ${reason}` : ''}.${tellTenant ? ` ${tenantName(r.tenant)} gets a message that it was declined.` : ''} It’s under Recently Closed.`,
                });
                setDeclining(null);
                setExpandedId(null);
              }}
              onCancel={() => setDeclining(null)}
            />
          )}
          {/* Review change: Approve & get quotes opens its dialog; approving takes the report off the queue */}
          {quoting && (
            <GetQuotesDialog
              job={quoting.title}
              property={quoting.property}
              trade={quoting.trade}
              estimate={quoting.estimate}
              photos={quoting.photos}
              tenant={/^Units?\b/.test(quoting.tenant) ? 'the tenant' : tenantName(quoting.tenant).split(' ')[0]}
              onApprove={({ pros, deadline, limit, sharePhotos, tellTenant }) => {
                const r = quoting;
                // Review change: moves to Active · Getting quotes (was taken off the page)
                move(r.id, 'quoting', `Quotes due within ${deadline}`);
                setNotice({
                  title: `Getting quotes: ${r.title}`,
                  body: `Your agent is asking ${pros} ${r.trade.toLowerCase()} pros near ${r.property}${sharePhotos ? ', with the photos' : ''}. Quotes due within ${deadline}; approved up to ${limit}.${tellTenant ? ` ${tenantName(r.tenant)} gets a text when a visit is booked.` : ''} It’s now in Active.`,
                });
                setQuoting(null);
                setExpandedId(null);
              }}
              onCancel={() => setQuoting(null)}
            />
          )}
          {/* Review change: Approve a known vendor opens its dialog; approving takes the report off the queue */}
          {approving && (
            <KnownVendorDialog
              job={approving.title}
              property={approving.property}
              trade={approving.trade}
              estimate={approving.estimate}
              tenant={/^Units?\b/.test(approving.tenant) ? 'the tenant' : tenantName(approving.tenant).split(' ')[0]}
              onApprove={({ vendor, limit, visit, tellTenant }) => {
                const r = approving;
                // Review change: moves to Active · Scheduled for the pro's visit (was taken off the page)
                move(r.id, 'scheduled', visit.charAt(0).toUpperCase() + visit.slice(1));
                setNotice({
                  title: `Approved: ${vendor} for ${r.title}`,
                  body: `${r.property} · up to ${limit} · ${visit}.${tellTenant ? ` ${tenantName(r.tenant)} gets a text with the visit time.` : ''} It’s now in Active.`,
                });
                setApproving(null);
                setExpandedId(null);
              }}
              onCancel={() => setApproving(null)}
            />
          )}
          {notice && (
            <Banner tone="success" title={notice.title}>
              {notice.body}
            </Banner>
          )}
    </>
  );
  const sections = (
    <>
          {/* Review change: the display-only filter tags (All properties, Routine, Emergency, Oldest first) are removed;
              they didn't filter anything (the queue is always oldest first) */}
          {/* Review change: the rows are an accordion. Clicking a job (or Enter / Space on it) opens its details right
              under it: tenant, urgency, agent triage, estimate, photos, damage flag and the actions; clicking it again
              closes it. One job is open at a time and all start closed. This replaces the details card on the right, so
              the table uses the full width. */}
          {/* Review change: the jobs in four sections down the page (Awaiting Approval, Active, Recently Closed, then Upkeep Tasks),
              each the same table with a Status column; Closed starts collapsed */}
          {stateBlock() ??
            SECTIONS.map((sec) => {
              const rows = rowsIn(sec.id);
              if (embedded && rows.length === 0) return null;
              const collapsed = sec.id === 'closed' && !showClosed;
              return (
                <section key={sec.id} className="hc-c86-section" aria-labelledby={`hc-c86-sec-${sec.id}`}>
                  <div className="hc-c86-section__head">
                    <h2 id={`hc-c86-sec-${sec.id}`} className="hc-large-bold hc-c86-queue-title">
                      {sec.title} <span className="hc-c86-section__count">{rows.length}</span>
                    </h2>
                    <span className="hc-small hc-muted hc-c86-section__note">{sec.note}</span>
                    {sec.id === 'closed' && rows.length > 0 && (
                      <Button size="tiny" variant="secondary" aria-expanded={showClosed} onClick={() => setShowClosed((v) => !v)}>
                        {showClosed ? 'Hide' : `Show ${rows.length}`}
                      </Button>
                    )}
                  </div>
                  {collapsed ? null : rows.length === 0 ? (
                    <p className="hc-medium hc-muted hc-c86-section__empty">{sec.empty}</p>
                  ) : (
                    // Review change: the shared DataTable (search, sort, filter, reorder), one per section
                    sec.id === 'planned' ? jobTable('jobs-planned', 'upkeep tasks', rows, 'Task') : jobTable(`jobs-${sec.id}`, `${sec.title.toLowerCase()} projects`, rows)
                  )}
                </section>
              );
            })}
    </>
  );
  if (embedded) {
    // Review change: on a property's page the jobs are one stacked list (no status section titles), in the Jobs page's
    // order: Awaiting Approval, Active, then Recently Closed. The landlord's own upkeep is a list of its own under them
    const all = SECTIONS.filter((sec) => sec.id !== 'planned').flatMap((sec) => rowsIn(sec.id));
    const upkeep = rowsIn('planned');
    return (
      <div className="hc-c86-embedded">
        {dialogs}
        {stateBlock() ??
          // Review change: one header row at the top of the stacked list; the shared DataTable (search, sort, filter,
          // reorder)
          (<>
            {all.length > 0 && jobTable('jobs-property', 'projects', all)}
            {upkeep.length > 0 && (
              <section className="hc-c86-section" aria-labelledby="hc-c86-sec-upkeep">
                <h2 id="hc-c86-sec-upkeep" className="hc-large-bold hc-c86-queue-title">
                  Upkeep Tasks <span className="hc-c86-section__count">{upkeep.length}</span>
                </h2>
                {jobTable('tasks-property', 'upkeep tasks', upkeep, 'Task')}
              </section>
            )}
          </>)}
      </div>
    );
  }

  return (
    <WebShell role="landlord" nav="jobs">
      <div className="hc-c86-web">
        <header className="hc-c86-web__head">
          <div className="hc-c86-web__title">
            {/* Review change: the page is titled Jobs (shown JOBS, like every page title); the table card below is
                the Approval queue */}
            <h1 className="hc-h2">Projects</h1>
            <p className="hc-medium hc-muted">Every project on your properties, from new tenant reports to paid work · first decision wins</p>
          </div>
          {/* Review change: the Approval rules button (and its dialog) is removed from the top of the page; each
              property's rules are set from its own page */}
        </header>
        {dialogs}
        {sections}
      </div>
    </WebShell>
  );
}
