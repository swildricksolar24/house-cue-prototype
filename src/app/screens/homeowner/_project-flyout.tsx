import { Button } from '../../../components/Button/Button';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { Flyout } from '../../shells/Flyout';
import { Fact, GlanceCard, GlanceHead, NeedsCard, type Attention, type GlanceNav } from './_glance';
import { projectMoney as money, useProject, type Project } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { initials, messagePro, withEdit } from './_project-parts';
import { canWrite, coverEnded, healthOf, planOf, quietNeed, watchOn, type Need } from './_project-watch';
import { shortDay } from './_request-changes';
import { nextVisit, visitCount } from './_visits';
import { jobIconKind, TaskIcon } from './_task-icon';
import { groupTone, tenantJobList, type TenantJob } from './_tenant-jobs';

/**
 * Review change: a project at a glance, in a flyout over the Projects list (shells/Flyout.tsx): how it's going in your
 * agent's words, what needs you, who's doing it, the visit and the money, and what happens next. Only to look: each thing
 * that needs you goes to the tab of its page (_project-page.tsx) where it's done, as the work, payments and sign-off stay
 * there.
 */
type Props = { row: TenantJob; nav: GlanceNav; /** Its page, on one of its tabs */ onPage: (tab?: string) => void; onClose: () => void };

export function ProjectFlyout(props: Props) {
  const { persona } = useTenantInvite();
  const raw = useProject(props.row.id, tenantJobList(persona));
  const edit = useProjectEdits()[props.row.id];
  return raw ? <Glance {...props} p={withEdit(raw, edit)} /> : null;
}

const NEED_ICON: Record<Need['tab'], IconName> = { overview: 'orders', plan: 'calendar', work: 'checklist', payments: 'dollar-sign' };
const NEXT_MAX = 3;

/** What it costs, and where the money is now */
function priceOf(p: Project): [string, string?] {
  if (!p.price) return p.budget ? [p.budget, 'Budget'] : [p.closed ? 'Not recorded' : 'Not set yet'];
  if (p.payDirect) return [money(p.total), p.money.logged ? `${money(p.money.logged)} paid, ${money(Math.max(0, p.total - p.money.logged))} left` : 'You pay them directly'];
  if (p.money.frozen) return [money(p.total), `${money(p.money.held)} frozen until it’s fixed`];
  if (p.stage === 'done') return [money(p.total), p.money.holdback ? `${money(p.money.holdback.amount)} still held, until ${p.money.holdback.until}` : 'Paid'];
  if (p.money.paidToPro) return [money(p.total), `${money(p.total - p.money.logged - p.money.due)} approved, ${money(p.money.held)} still held`];
  return [money(p.total), p.money.held ? `${p.money.held === p.total ? 'Held' : `${money(p.money.held)} held`}, not paid yet` : undefined];
}

function Glance({ row, nav, onPage, onClose, p }: Props & { p: Project }) {
  // Handled by you: your agent stays out of it, as on the page
  const watch = p.selfRun ? undefined : watchOn(p);
  const health = healthOf(p);
  // What needs you shows for one you handle yourself too
  const asks = watchOn(p);
  const needs = [...(asks?.needs ?? []), ...(asks?.quiet ?? [])].map((n): Attention => ({ quiet: { id: n.id, text: n.text, leave: n.leave, now: p.mine.quiet?.[n.id], set: (q) => quietNeed(p, n, q) }, key: n.id, tone: n.go === 'Get Ready' ? 'info' : 'warning', icon: NEED_ICON[n.tab], title: n.text, go: n.go, onGo: () => onPage(n.tab) }));
  const next = p.closed || p.phase < 0 ? [] : planOf(p).filter((m) => m.state !== 'done').slice(0, NEXT_MAX);
  const done = p.scope.filter((s) => s.proDone).length;
  const [price, priceSub] = priceOf(p);
  const visit = p.stage === 'done' ? undefined : nextVisit(p);
  return (
    <Flyout
      label={`${p.title}, project at a glance`}
      title="Project"
      {...nav}
      footer={
        <>
          <Button onClick={() => onPage()}>Visit Full Page</Button>
          {canWrite(p) && (
            <Button variant="secondary" leadingIcon="chat" onClick={() => (onClose(), messagePro(p, p.pro!.name, p.pro!.trade))}>
              Message the Pro
            </Button>
          )}
        </>
      }
      onClose={onClose}
    >
      <GlanceHead
        icon={
          <span className="hc-apf-icon hc-apf-icon--small" aria-hidden>
            <TaskIcon kind={row.icon ?? jobIconKind(p.title)} />
          </span>
        }
        title={p.title}
        line={[p.ref, p.category].filter(Boolean).join(' · ')}
      >
        <StatusPill label={row.status} tone={groupTone(row)} />
        {health && health.label !== 'Done' && <StatusPill label={health.label} tone={health.tone} />}
      </GlanceHead>

      {watch ? (
        <GlanceCard title={p.outside ? 'Tracking Only' : 'Your Agent’s Update'}>
          <div className="hc-proj-agent hc-proj-agent--plain">
            <Icon name={p.outside ? 'information' : 'agent'} size={24} />
            <div>
              <p className="hc-medium-semibold">{watch.title}</p>
              <p className="hc-medium">{watch.body}</p>
            </div>
          </div>
        </GlanceCard>
      ) : (
        <p className="hc-medium">{/[.!?]$/.test(p.next) ? p.next : `${p.next}.`}</p>
      )}

      {asks && (needs.length > 0 || (watch && !p.closed)) && <NeedsCard key={p.id} title="Needs You" items={needs} />}

      <GlanceCard title="Overview">
        {p.pro && (
          <div className="hc-proj-pro">
            <span className="hc-proj-avatar hc-proj-avatar--small" aria-hidden>
              {initials(p.pro.name)}
            </span>
            <div className="hc-proj-pro__text">
              <p className="hc-medium-semibold">{p.pro.name}</p>
              <p className="hc-small hc-muted">{p.outside ? 'Added by you · not on HouseCue' : [p.pro.trade, p.pro.rating && `★ ${p.pro.rating}`].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
        )}
        <dl className="hc-apf-facts">
          {!p.pro && <Fact label="Vendor" value="Not chosen yet" />}
          <Fact label="Visit" value={visit?.when ?? p.visit?.when ?? 'Not booked'} sub={[visitCount(p, visit), visit?.was ? `Was ${visit.was}` : visit?.status].filter(Boolean).join(' · ') || undefined} />
          <Fact label="Price" value={price} sub={priceSub} />
          {(p.needBy || !p.closed) && <Fact label="Finish By" value={p.needBy ? shortDay(p.needBy) : <span className="hc-muted">Not set</span>} />}
          {p.scope.length > 0 && p.phase >= 2 && !p.outside && !p.mine.doneDirect && <Fact label="Work" value={`${done} of ${p.scope.length} items done`} />}
          {p.warranty && <Fact label="Warranty" value={p.warranty.label} sub={`${coverEnded(p) ? 'Ended' : 'Until'} ${p.warranty.until}`} />}
          {p.description && p.description !== p.title && <Fact wide label="What It’s About" value={p.description} />}
        </dl>
      </GlanceCard>

      {next.length > 0 && (
        <GlanceCard title="What’s Next">
          <ol className="hc-apf-list">
            {next.map((m) => (
              <li key={m.key} className="hc-apf-next">
                <span className="hc-medium">{m.title}</span>
                <span className="hc-small hc-muted">{m.when}</span>
              </li>
            ))}
          </ol>
        </GlanceCard>
      )}
    </Flyout>
  );
}
