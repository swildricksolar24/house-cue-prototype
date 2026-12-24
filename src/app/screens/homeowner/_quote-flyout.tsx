import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { listJoin } from '../../format';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { Flyout } from '../../shells/Flyout';
import { CostCard, PickCard } from './_agent-advice';
import { FeedbackLine } from './_agent-feedback';
import { TakesFlyout } from './_agent-take';
import { proPath } from './_find-pro-views';
import { Fact, GlanceCard, GlanceHead, GlanceTabs, NeedsCard, type Attention, type GlanceNav, type GlanceTab } from './_glance';
import { daysLeft, EXPIRES_SOON } from './_list-summary';
import { badgesFor, liveQuotes, ProFlyout, QuoteFlyout } from './_pro-flyout';
import { projectMoney as money, useProject, type Project, type ProjectQuote } from './_project-data';
import { useProjectEdits, type ProjectEdit } from './_project-edits';
import { agentPick, initials, projectPath, quoteAppliance, quotePath, withEdit, type From } from './_project-parts';
import { adviceFor } from './_quote-advice';
import { useQuoteDesk } from './_quote-desk';
import { inOrder, quoteWord } from './_quote-vendors';
import type { QuoteRow } from './_quotes';
import { shortDay } from './_request-changes';
import { TaskIcon } from './_task-icon';
import { tenantJobList } from './_tenant-jobs';

/**
 * Review change: a quote request at a glance, in a flyout over the Quotes list (shells/Flyout.tsx): what's waiting on you,
 * then three tabs: Quotes (each vendor's, which opens in full here with a way back, to choose, ask or decline), Agent's
 * Advice (not when you handle it yourself) and Details. Comparing side by side, messages, confirmations and changing the
 * request stay on its page (_quote-page.tsx). The pop-ups are the page's own (_quote-desk.tsx).
 */
type Props = { row: QuoteRow; nav: GlanceNav; from: From; /** Its page, on one of its tabs */ onPage: (tab?: string) => void; onClose: () => void };

export function QuoteGlance(props: Props) {
  const { persona } = useTenantInvite();
  const raw = useProject(props.row.id, tenantJobList(persona));
  const edit = useProjectEdits()[props.row.id];
  return raw?.quoteRef ? <Glance {...props} p={withEdit(raw, edit)} edit={edit} /> : null;
}

/** The rest are on the quote itself */
const BADGES_MAX = 2;

type View = null | { kind: 'quote' | 'pro' | 'takes'; name: string; order?: string[]; /** Where Back goes, when not to the request */ after?: View };

function Glance({ row, nav, from, onPage, onClose, p, edit }: Props & { p: Project; edit?: ProjectEdit }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('quotes');
  const [view, setView] = useState<View>(null);
  const desk = useQuoteDesk(p, edit, { onBooked: () => navigate(`${projectPath(p.id, from)}&booked=1`), onMessage: onClose });
  const { actions, say } = desk;
  const notice = desk.toast && (
    <Banner tone="success" title={desk.toast} onClose={() => say('')}>
      {null}
    </Banner>
  );
  const open = actions.open;
  const chosen = p.isQuote ? undefined : p.quotes.find((q) => q.status === 'chosen');
  const received = inOrder(p.quotes.filter((q) => q.price && q.status !== 'waiting'));
  const live = liveQuotes(p);
  const waiting = p.quotes.filter((q) => q.status === 'waiting');
  const pick = p.selfRun ? null : agentPick(p.quotes, p.priorities);
  const go = (next: View) => (say(''), setView(next));

  /* ---- One vendor's quote or profile, or the agent's takes, in place of the request ---- */
  if (view) {
    const back = { to: view.after?.kind === 'takes' ? 'My Take' : view.after ? 'Quote' : 'Quotes', onClick: () => go(view.after ?? null) };
    return (
      <>
        {view.kind === 'takes' ? (
          <TakesFlyout p={p} open={open} at={view.name} back={{ to: 'Agent’s Advice', onClick: () => go(null) }} notice={notice} onDecline={actions.onDecline} onUndo={actions.onUndo} onFeedback={actions.onFeedback} onReview={(name, order) => go({ kind: 'quote', name, order, after: { kind: 'takes', name } })} onClose={onClose} />
        ) : view.kind === 'pro' ? (
          <ProFlyout p={p} names={[view.name]} name={view.name} actions={actions} back={back} notice={notice} onName={() => {}} onReview={() => go(view.after ?? null)} onFull={(name) => navigate(proPath(name, `&${quotePath(p.id, from, 'compare').split('?')[1]}`))} onNudge={desk.nudge} onClose={onClose} />
        ) : (
          <QuoteFlyout
            p={p}
            names={view.order ?? received.map((q) => q.pro)}
            name={view.name}
            pickName={pick?.pick.pro}
            estimate={p.mine.estimates?.[view.name]}
            actions={actions}
            back={back}
            notice={notice}
            onName={(name) => go({ ...view, name })}
            onProfile={(name) => go({ kind: 'pro', name, after: view })}
            onSeen={desk.seen}
            onClose={onClose}
          />
        )}
        {desk.dialogEl}
      </>
    );
  }

  /* ---- What's waiting on you ---- */
  const left = daysLeft(row);
  const needs: Attention[] = [
    ...(open && p.phase === 0
      ? [{
          key: 'ok',
          tone: 'warning' as const,
          icon: 'checklist' as const,
          title: 'Approve it so your agent can get quotes',
          detail: `It asks 3 trusted pros near you. ${p.budget ? `${p.budget}. ` : ''}Nothing is booked or paid until you choose.`,
          actions: (
            <>
              <Button size="small" onClick={desk.approve}>
                Approve and Get Quotes
              </Button>
              <Button variant="tertiary" size="small" className="hc-qv-decline" aria-haspopup="dialog" onClick={() => desk.setDialog('decline')}>
                Decline
              </Button>
            </>
          ),
        }]
      : []),
    ...(open && live.length && left !== null && left >= 0 && left <= EXPIRES_SOON
      ? [{ key: 'expires', tone: 'warning' as const, icon: 'clock' as const, title: `Expires ${left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`}`, detail: `The price${live.length > 1 ? 's' : ''} may change after ${row.expires}, so choose before then.` }]
      : []),
    ...(chosen ? [{ key: 'chosen', tone: 'info' as const, icon: 'success' as const, title: `You chose ${chosen.pro}`, detail: `It’s now project ${p.ref}.`, go: 'Open Project', onGo: () => navigate(projectPath(p.id, from)) }] : []),
  ];

  /* ---- Quotes ---- */
  const quoteRow = (q: ProjectQuote) => {
    const word = quoteWord(q, !open);
    return (
      <li key={q.id}>
        <button type="button" className="hc-apf-row hc-focus-ring" onClick={() => go({ kind: 'quote', name: q.pro })}>
          <span className="hc-proj-avatar hc-proj-avatar--small" aria-hidden>
            {initials(q.pro)}
          </span>
          <span>
            <span className="hc-medium-semibold">{q.pro}</span>
            <span className="hc-small hc-muted">{[open && q.earliest && `Can come ${q.earliest}`, q.rating && `★ ${q.rating}`].filter(Boolean).join(' · ')}</span>
            <span className="hc-qv-tags">
              {pick?.pick.id === q.id && <StatusPill label="Agent’s pick" tone="info" />}
              {q.status !== 'in' && <StatusPill label={word.label} tone={word.tone} />}
              {(open ? badgesFor(q, live).slice(0, BADGES_MAX) : []).map((b) => (
                <StatusPill key={b} label={b} tone="success" />
              ))}
            </span>
          </span>
          <span className="hc-large-bold">{money(q.price!)}</span>
        </button>
      </li>
    );
  };
  const quotesTab = (
    <Card gap={3} aria-label="Quotes">
      {received.length ? <ul className="hc-apf-list">{received.map(quoteRow)}</ul> : <p className="hc-medium hc-muted">{!open ? 'No quotes came in.' : p.phase === 0 ? 'No one has been asked yet.' : 'No quotes yet. They usually come in within a day.'}</p>}
      {open && waiting.length > 0 && (
        <p className="hc-small hc-muted hc-apf-line">
          <Icon name="clock" size={16} />
          <span>
            Still waiting on {listJoin(waiting.map((q) => q.pro))}
            {p.quotesDue ? `, due ${p.quotesDue}` : ''}
          </span>
        </p>
      )}
      {live.length > 1 && (
        <Button variant="link" size="small" className="hc-apf-link" onClick={() => onPage('compare')}>
          Compare Side by Side
        </Button>
      )}
    </Card>
  );

  /* ---- Agent's Advice ---- */
  const advice = adviceFor(p.title, p.description);
  const adviceTab = (
    <>
      <PickCard p={p} padding="medium" open={open} chosen={chosen?.pro} actions={actions} onTakes={() => go({ kind: 'takes', name: '' })} />
      <CostCard p={p} padding="medium" advice={advice} />
      <GlanceCard title="What Could Raise the Price">
        <ul className="hc-quote-list">
          {advice.raises.map((x) => (
            <li key={x} className="hc-medium">
              <Icon name="warning" size={20} /> {x}
            </li>
          ))}
        </ul>
        <FeedbackLine p={p} on="raise" onFeedback={actions.onFeedback} />
      </GlanceCard>
    </>
  );

  /* ---- Details ---- */
  const photos = p.photos.filter((ph) => ph.phase === 'Reported');
  const about = p.links.map((l) => l.title).join(', ') || quoteAppliance(p);
  const none = <span className="hc-muted">Not set</span>;
  const detailsTab = (
    <GlanceCard title="What You Asked For">
      <p className="hc-medium">{p.description || p.title}</p>
      {photos.length > 0 && (
        <span className="hc-proj-thumbs">
          {photos.map((ph) => (
            <span key={ph.id} className="hc-proj-thumb">
              <ImagePlaceholder label={ph.label} height={72} />
            </span>
          ))}
        </span>
      )}
      <dl className="hc-apf-facts">
        {p.facts.map((x) => (
          <Fact key={x.id} label={x.q} value={x.a} />
        ))}
        <Fact label="Kind of Work" value={p.category} />
        {about && <Fact label="For" value={about} />}
        <Fact label="Asked" value={p.reported} />
        <Fact label="Finish By" value={p.needBy ? shortDay(p.needBy) : none} />
        {open && live.length > 0 && <Fact label="Quotes Expire" value={row.expires ?? none} />}
        {p.budget && <Fact label="Budget" value={p.budget} />}
        <Fact wide label="What Matters Most" value={p.priorities.length ? p.priorities.join(', ') : none} />
      </dl>
    </GlanceCard>
  );

  const tabs: GlanceTab[] = [
    { id: 'quotes', label: 'Quotes', count: received.length || undefined, content: quotesTab },
    ...(p.selfRun || (!open && !received.length) ? [] : [{ id: 'advice', label: 'Agent’s Advice', content: adviceTab }]),
    { id: 'details', label: 'Details', content: detailsTab },
  ];
  return (
    <>
      <Flyout label={`${p.title}, quote at a glance`} title="Quote" {...nav} onMove={(i) => (say(''), nav.onMove(i))} notice={notice} footer={<Button onClick={() => onPage()}>Visit Full Page</Button>} onClose={onClose}>
        <GlanceHead
          icon={
            <span className="hc-apf-icon hc-apf-icon--small" aria-hidden>
              <TaskIcon kind={row.icon} />
            </span>
          }
          title={p.title}
          line={[row.ref, p.isQuote ? row.about : p.category].filter(Boolean).join(' · ')}
        >
          <StatusPill label={row.status} tone={row.tone} />
        </GlanceHead>
        {needs.length > 0 && <NeedsCard title={chosen ? 'What Happened' : 'Needs You'} items={needs} />}
        <GlanceTabs label="Quote sections" tabs={tabs} current={tab} onPick={setTab} />
      </Flyout>
      {/* Beside the flyout, not in it: its arrow keys and Esc stay out of the pop-ups */}
      {desk.dialogEl}
    </>
  );
}
