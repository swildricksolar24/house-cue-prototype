import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useNewUser } from '../../prototype/newUser';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { FormDialog } from '../../shells/EditDialog';
import { Flyout } from '../../shells/Flyout';
import { Fact, GlanceCard, GlanceTitle, NeedsCard, type Attention, type GlanceNav } from './_glance';
import { BookAgainDialog, CameBackDialog, ReviewProDialog, useMyReview } from './_project-after';
import { PHASES, phaseLabel, projectMoney as money, useProject, type ChangeOrder, type Project } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { initials, messagePro, projectPath, Steps, withEdit } from './_project-parts';
import { SectionPill } from './_project-pay';
import { VisitDialog, visitAskText } from './_project-schedule';
import { canWrite, coverEnded, healthOf, planOf, quietNeed, readyFor, sectionNow, takeOnChange, tickReady, waitingChange, watchOn, type Need } from './_project-watch';
import { answerChange } from './_project-work';
import { shortDay } from './_request-changes';
import { agree, refuse } from './_visit-actions';
import { askedOf, visitAskId, visitCount, visitsOf, type Visit } from './_visits';
import { groupTone, tenantJobList, type TenantJob } from './_tenant-jobs';

/**
 * Review change: a project at a glance, in a flyout over the Projects list (shells/Flyout.tsx). Its name and status stay at
 * the top. One card has your agent's word on it and what needs you under it; the quick things are answered right there (a
 * visit time, what to get ready, an extra charge, which asks you to confirm as it's money). Checking the work, signing off
 * and paying stay on its page (_project-page.tsx), with the photos. Then how far it's got and the one next step, and the
 * facts: each visit, each section of the payment. A finished one starts with its warranty, and the button beside Visit Full
 * Page is what you'd do next: review the pro, report a problem while it's covered, or book them again after that.
 */
type Props = { row: TenantJob; nav: GlanceNav; /** Its page, on one of its tabs */ onPage: (tab?: string) => void; onClose: () => void };

export function ProjectFlyout(props: Props) {
  const { persona } = useTenantInvite();
  const raw = useProject(props.row.id, tenantJobList(persona));
  const edit = useProjectEdits()[props.row.id];
  return raw ? <Glance {...props} p={withEdit(raw, edit)} /> : null;
}

const NEED_ICON: Record<Need['tab'], IconName> = { overview: 'orders', plan: 'calendar', work: 'checklist', payments: 'dollar-sign' };

/** What it costs, and where the money is now */
function priceOf(p: Project): [string, string?] {
  if (!p.price) return p.budget ? [p.budget, 'Budget'] : [p.closed ? 'Not recorded' : 'Not set yet'];
  if (p.payDirect) return [money(p.total), p.money.logged ? `${money(p.money.logged)} paid, ${money(Math.max(0, p.total - p.money.logged))} left` : 'You pay them directly'];
  if (p.money.frozen) return [money(p.total), `${money(p.money.held)} frozen until it’s fixed`];
  if (p.stage === 'done') return [money(p.total), p.money.holdback ? `${money(p.money.holdback.amount)} still held, until ${p.money.holdback.until}` : 'Paid'];
  const section = sectionNow(p);
  const change = waitingChange(p);
  // What of it waits on you
  const waits = [section && `${money(section.amount)} of it waits for your OK`, change?.amount && `They’ve asked for ${money(change.amount)} more`].filter(Boolean).join('. ');
  const now = p.money.paidToPro ? `${money(p.total - p.money.logged - p.money.due)} approved, ${money(p.money.held)} still held` : p.money.held ? `${p.money.held === p.total ? 'Held' : `${money(p.money.held)} held`}, not paid yet` : '';
  return [money(p.total), [now, waits].filter(Boolean).join('. ').replace(/(\. .*[^.])$/, '$1.') || undefined];
}

/** Whose answer a new visit waits on, or where the visit is */
const visitState = (v: Visit) => (v.ask ? (v.ask.by === 'you' ? 'Waiting on Them' : 'Waiting on You') : v.status);

type Dialog = null | { kind: 'time'; v: Visit } | { kind: 'change'; c: ChangeOrder; answer: 'Approved' | 'Declined' } | { kind: 'review' | 'back' | 'again' };

function Glance({ row, nav, onPage, onClose, p }: Props & { p: Project }) {
  const navigate = useNavigate();
  const from = useSearchParams()[0].get('tab') === 'jobs' ? 'property' : 'jobs';
  const fresh = useNewUser() === 'homeowner';
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState('');
  const close = () => setDialog(null);
  const done = (m: string) => (close(), setToast(m));
  const reviewed = !!useMyReview(p, fresh) || !!p.mine.rating;
  // Handled by you: your agent stays out of it, as on the page. What needs you shows either way
  const asks = watchOn(p);
  const watch = p.selfRun ? undefined : asks;
  const health = healthOf(p);
  const ready = readyFor(p);

  /* ---- What needs you: answered here when it's quick ---- */
  const visitAsks = askedOf(p, 'you');
  const answers = (n: Need): Partial<Attention> => {
    const v = visitAsks.find((x) => visitAskId(x) === n.id);
    if (v)
      return {
        icon: 'schedule',
        detail: visitAskText(p, 'you', v),
        go: undefined,
        actions: (
          <>
            <Button size="small" onClick={() => setToast(agree(p, v, 'you'))}>
              That Works
            </Button>
            <Button size="small" variant="secondary" aria-haspopup="dialog" onClick={() => setDialog({ kind: 'time', v })}>
              Pick Another Time
            </Button>
            <Button size="small" variant="secondary" onClick={() => setToast(refuse(p, v, 'you'))}>
              {v.isNew ? 'Not Needed' : 'Keep the Time'}
            </Button>
          </>
        ),
      };
    if (n.go === 'Get Ready')
      return {
        tone: 'info',
        go: undefined,
        detail: (
          <ul className="hc-apf-ready">
            {ready.map((x) => (
              <li key={x.id}>
                <Checkbox label={x.text} checked={!!p.mine.ready?.includes(x.id)} onChange={() => (setToast(ready.every((y) => y.id === x.id || p.mine.ready?.includes(y.id)) && !p.mine.ready?.includes(x.id) ? 'You’re ready for the visit.' : ''), tickReady(p, x.id))} />
              </li>
            ))}
          </ul>
        ),
      };
    const c = n.id.startsWith('change:') ? waitingChange(p) : undefined;
    if (c)
      return {
        detail: (
          <>
            {c.why && <span>“{c.why}”</span>}
            {!p.selfRun && <span>My take: {takeOnChange(p, c).short}</span>}
          </>
        ),
        actions: (
          <>
            <Button size="small" aria-haspopup="dialog" onClick={() => setDialog({ kind: 'change', c, answer: 'Approved' })}>
              {c.amount ? `Approve ${money(c.amount)}` : 'Approve'}
            </Button>
            <Button size="small" variant="secondary" aria-haspopup="dialog" onClick={() => setDialog({ kind: 'change', c, answer: 'Declined' })}>
              Decline
            </Button>
            <Button size="small" variant="secondary" onClick={() => onPage(n.tab)}>
              See Why
            </Button>
          </>
        ),
        go: undefined,
      };
    return {};
  };
  const needs = [...(asks?.needs ?? []), ...(asks?.quiet ?? [])].map((n): Attention => ({ quiet: { id: n.id, text: n.text, leave: n.leave, now: p.mine.quiet?.[n.id], set: (q) => quietNeed(p, n, q) }, key: n.id, tone: 'warning', icon: NEED_ICON[n.tab], title: n.text, go: n.go, onGo: () => onPage(n.tab), ...answers(n) }));

  /* ---- Your agent's word on it: a finished one's is its warranty ---- */
  const covered = !!p.warranty && !coverEnded(p);
  const asWarranty = p.stage === 'done' && !!p.warranty && !p.mine.cameBack;
  const canReport = p.stage === 'done' && canWrite(p) && !p.mine.cameBack;
  const word = asWarranty
    ? { title: 'Warranty', aside: <StatusPill label={covered ? 'Active' : 'Ended'} tone={covered ? 'success' : 'neutral'} />, icon: 'shield' as IconName, lead: p.warranty!.label, body: [`${covered ? 'Covered until' : 'Ended'} ${p.warranty!.until}.`, p.money.holdback && `The last ${money(p.money.holdback.amount)} is held until ${p.money.holdback.until}, so say before then if anything comes back.`].filter(Boolean).join(' ') }
    : watch
      ? { title: p.outside ? 'Tracking Only' : 'Your Agent’s Update', aside: health && health.label !== 'Done' && !p.outside && <StatusPill label={health.label} tone={health.tone} />, icon: (p.outside ? 'information' : 'agent') as IconName, lead: watch.title, body: watch.body }
      : { title: 'Where It Stands', aside: health && health.label !== 'Done' && <StatusPill label={health.label} tone={health.tone} />, icon: 'orders' as IconName, lead: /[.!?]$/.test(p.next) ? p.next : `${p.next}.`, body: '' };

  /* ---- The button beside Visit Full Page: what you'd do at this point. Long after, a review matters less than booking again ---- */
  const next: { label: string; icon: IconName; onClick: () => void; dialog?: boolean } | undefined =
    p.stage === 'done' && p.pro && !reviewed && (covered || !p.warranty)
      ? { label: 'Leave a Review', icon: 'star', onClick: () => setDialog({ kind: 'review' }), dialog: true }
      : canReport && covered
        ? { label: 'Report a Problem', icon: 'warning', onClick: () => setDialog({ kind: 'back' }), dialog: true }
        : p.stage === 'done' && p.pro && !p.outside && !p.joined && !p.mine.cameBack
          ? { label: 'Book Again', icon: 'service', onClick: () => setDialog({ kind: 'again' }), dialog: true }
          : canWrite(p)
            ? { label: 'Message the Pro', icon: 'chat', onClick: () => (onClose(), messagePro(p, p.pro!.name, p.pro!.trade)) }
            : undefined;

  /* ---- How far it's got ---- */
  const step = p.closed || p.phase < 0 ? undefined : planOf(p).find((m) => m.state !== 'done');
  const at = p.phase - 2;
  const line = at >= 0 && !p.outside && !p.mine.doneDirect && !p.closed;
  const items = p.scope.filter((s) => s.proDone).length;

  /* ---- The facts ---- */
  const [price, priceSub] = priceOf(p);
  const visits = visitsOf(p);
  const coming = visits.filter((v) => v.status !== 'Done');
  const visit = coming[0] ?? visits.filter((v) => !v.isNew).pop();
  const oneVisit = p.stage === 'done' ? undefined : visit;
  const parts: ReactNode = p.sections.length > 0 && p.phase >= 2 && (
    <Fact
      wide
      label={`Paid in ${p.sections.length} Parts`}
      value={
        <ul className="hc-apf-parts">
          {p.sections.map((s) => (
            <li key={s.id}>
              <span>
                {s.name}, {money(s.amount)}
              </span>
              <SectionPill s={s} />
            </li>
          ))}
        </ul>
      }
    />
  );

  return (
    <>
      <Flyout
        label={`${p.title}, project at a glance`}
        head={
          <GlanceTitle title={p.title} line={[p.ref, p.category].filter(Boolean).join(' · ')}>
            <StatusPill label={row.status} tone={groupTone(row)} />
          </GlanceTitle>
        }
        {...nav}
        onMove={(i) => (setToast(''), nav.onMove(i))}
        notice={
          toast && (
            <Banner tone="success" title={toast} onClose={() => setToast('')}>
              {null}
            </Banner>
          )
        }
        footer={
          <>
            <Button onClick={() => onPage()}>Visit Full Page</Button>
            {next && (
              <Button variant="secondary" leadingIcon={next.icon} aria-haspopup={next.dialog ? 'dialog' : undefined} onClick={next.onClick}>
                {next.label}
              </Button>
            )}
          </>
        }
        onClose={onClose}
      >
        <NeedsCard title={word.title} aside={word.aside} items={needs} calm={p.closed || p.phase < 0 || p.outside ? null : undefined}>
          <div className="hc-proj-agent hc-proj-agent--plain hc-apf-word">
            <Icon name={word.icon} size={24} />
            <div>
              <p className="hc-medium-semibold">{word.lead}</p>
              {word.body && <p className="hc-medium">{word.body}</p>}
              {/* The review comes first at the bottom; what's covered can't wait for it */}
              {asWarranty && canReport && covered && !reviewed && (
                <Button variant="secondary" size="small" aria-haspopup="dialog" onClick={() => setDialog({ kind: 'back' })}>
                  Report a Problem
                </Button>
              )}
            </div>
          </div>
        </NeedsCard>

        {(line || step) && (
          <GlanceCard title={line ? 'Progress' : 'What’s Next'} aside={line && p.stage === 'in-progress' && p.scope.length > 0 && <span className="hc-small hc-muted">{`${items} of ${p.scope.length} items done`}</span>}>
            <div className="hc-apf-progress">
              {line && <Steps mobile label="Where this project is" at={at} finished={false} steps={PHASES.map((_, i) => ({ name: phaseLabel(p, i) }))} />}
              {step && (
                <div className="hc-apf-next">
                  <span className="hc-medium">{line && <span className="hc-muted">Next: </span>}{step.title}</span>
                  <span className="hc-small hc-muted">{step.when}</span>
                </div>
              )}
            </div>
          </GlanceCard>
        )}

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
            {coming.length > 1 ? (
              <Fact
                wide
                label={`${coming.length} Visits to Come`}
                value={
                  <ul className="hc-apf-parts">
                    {coming.map((v) => (
                      <li key={v.id}>
                        <span>
                          {v.when}
                          <span className="hc-small hc-muted">{v.what}</span>
                        </span>
                        <span className="hc-small hc-muted">{visitState(v)}</span>
                      </li>
                    ))}
                  </ul>
                }
              />
            ) : (
              <Fact label="Visit" value={oneVisit?.when ?? p.visit?.when ?? 'Not booked'} sub={[visitCount(p, oneVisit), oneVisit?.was ? `Was ${oneVisit.was}` : oneVisit && visitState(oneVisit)].filter(Boolean).join(' · ') || undefined} />
            )}
            <Fact label="Price" value={price} sub={priceSub} />
            {(p.needBy || !p.closed) && <Fact label="Finish By" value={p.needBy ? shortDay(p.needBy) : <span className="hc-muted">Not set</span>} />}
            {p.warranty && !asWarranty && <Fact label="Warranty" value={p.warranty.label} sub={`${coverEnded(p) ? 'Ended' : 'Until'} ${p.warranty.until}`} />}
            {parts}
            {p.description && p.description !== p.title && <Fact wide label="What It’s About" value={p.description} />}
          </dl>
        </GlanceCard>
      </Flyout>
      {/* Beside the flyout, not in it: its arrow keys and Esc stay out of the pop-ups */}
      {dialog?.kind === 'time' && <VisitDialog p={p} side="you" visit={dialog.v} onSay={done} onCancel={close} />}
      {dialog?.kind === 'change' && (
        <FormDialog
          title={dialog.answer === 'Approved' ? `Approve ${dialog.c.amount ? money(dialog.c.amount) : 'the change'}?` : 'Decline the change?'}
          description={
            dialog.answer === 'Declined'
              ? `${dialog.c.label}. ${p.pro?.name} is told, and finishes the work you agreed for ${money(p.total)}.`
              : `${dialog.c.label}. ${dialog.c.amount ? `The price goes from ${money(p.total)} to ${money(p.total + dialog.c.amount)}. ${p.payDirect ? 'You pay them directly.' : 'It isn’t paid until you’ve checked the work.'}` : 'It doesn’t cost any more.'} ${p.pro?.name} is told to carry on.`
          }
          fields={[]}
          values={{}}
          submitLabel={dialog.answer === 'Approved' ? (dialog.c.amount ? `Approve ${money(dialog.c.amount)}` : 'Approve') : 'Decline'}
          onSave={() => done(answerChange(p, dialog.c.label, dialog.answer))}
          onCancel={close}
        />
      )}
      {dialog?.kind === 'review' && <ReviewProDialog p={p} fresh={fresh} onDone={done} onCancel={close} />}
      {dialog?.kind === 'back' && <CameBackDialog p={p} onDone={done} onCancel={close} />}
      {dialog?.kind === 'again' && <BookAgainDialog p={p} onBooked={(id) => navigate(`${projectPath(id, from)}&booked=1`)} onCancel={close} />}
    </>
  );
}
