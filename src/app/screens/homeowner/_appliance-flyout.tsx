import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { Flyout } from '../../shells/Flyout';
import { AddProjectDialog } from './_add-project-dialog';
import { NeedsCard, type Attention } from './_glance';
import { accountState, itemDetails } from './_item-details';
import { ageOf, brandAndModel, warrantiesOf, warrantyLine, yearsOld } from './_item-facts';
import { findItem, isAddedItem, loadItemExtras, useItemsChanged } from './_items';
import { shortIso } from './_owner-jobs';
import { buildProject, findProjectBase, savedJobNow, useProjectStates } from './_project-data';
import { projectPath, quotePath } from './_project-parts';
import { quietNeed, watchOn } from './_project-watch';
import { isQuiet, quietWord, setItemQuiet, useItemQuiet } from './_quiet';
import { quietQuote, useQuoteRows } from './_quotes';
import { RecordDialog, type RecordView } from './_record-dialog';
import { useRecordNotes } from './_record-notes';
import { planTaskId } from './_saved-tasks';
import { TaskDialog } from './_task-dialogs';
import { TaskIcon } from './_task-icon';
import { dayLabel, daysBetween, shownDue, TODAY, useTasks, type Task } from './_tasks';
import { tenantJobList } from './_tenant-jobs';
import { useListedJobs } from './_tenant-jobs-list';
import { warrantyActive, warrantyEnd, warrantyEnds } from './_warranties';
import './_appliance-flyout.css';

/**
 * Review change: an appliance at a glance, in a flyout over the Appliances list (shells/Flyout.tsx): what it is, what
 * needs the homeowner first (quotes to compare, a project waiting on them, overdue tasks, a warranty about to end or just
 * ended, its age, a device to sign in to, their own pop-up notes), its key facts, what's coming up and the last work done.
 * No tabs: Visit Full Page goes to its page (C23), where everything can be changed. The arrows go through the list.
 */
type Coming = { key: string; icon: IconName; title: string; when: string; status: string; tone: StatusTone; open: RecordView };

/** A warranty is worth a mention this many days before it ends, and for a year after */
const ENDS_SOON = 90;
const COMING_MAX = 4;
const TONE_RANK: Record<Attention['tone'], number> = { danger: 0, warning: 1, info: 2 };
/** "Water Heater" → "water heater"; "AC / Heat Pump" keeps its AC */
const inWords = (name: string) => name.split(' ').map((w) => (/^[A-Z]{2}/.test(w) ? w : w.toLowerCase())).join(' ');
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthYear = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

export function ApplianceFlyout({ id, ids, onGo, onPage, onClose }: { id: string; /** The list's appliances, in its order */ ids: string[]; onGo: (id: string) => void; /** Its page (C23), on one of its tabs */ onPage: (id: string, tab?: string) => void; onClose: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  useItemsChanged();
  const navigate = useNavigate();
  const flow = useFlow();
  const item = findItem(id, fresh);
  const details = fresh ? undefined : itemDetails[item.id];
  const extras = loadItemExtras(fresh, item.id);
  const { brand, model } = brandAndModel(fresh, item);
  const same = (name: string) => name.trim().toLowerCase() === item.name.toLowerCase();
  const [record, setRecord] = useState<RecordView | null>(null);
  const [adding, setAdding] = useState(false);
  const [snoozing, setSnoozing] = useState<Task | null>(null);
  const itemQuiet = useItemQuiet();
  const requestQuotes = (typed = '') => flow.go('C13', `?from=jobs&item=${encodeURIComponent(item.id)}${typed && `&${typed}`}`);

  /* ---------- what's on it now ---------- */
  const { tasks } = useTasks();
  const mine = tasks.filter((t) => same(t.system) && !t.off && !t.parent);
  const quotes = useQuoteRows().filter((q) => (q.review || (q.open && q.asks.length && quietWord(q.asks.map((a) => a.now)))) && same(q.about));
  const { persona } = useTenantInvite();
  const states = useProjectStates();
  const all = tenantJobList(persona);
  const needing = useListedJobs(true, 'jobs', ['upcoming', 'active']).flatMap((j) => {
    const base = findProjectBase(j.id, all);
    const p = base && buildProject(base, states[j.id] ?? {});
    // The sample's places are short ("Kitchen · disposal")
    const about = p?.room.split(' · ').some((r) => r && item.name.toLowerCase().endsWith(r.toLowerCase()));
    const watch = p && about && !p.closed ? watchOn(p) : undefined;
    // The first thing it needs, and any you snoozed or ignored
    return p && watch ? [...watch.needs.slice(0, 1), ...watch.quiet].map((need) => ({ id: j.id, title: j.title, need, p })) : [];
  });
  const { notes } = useRecordNotes({ kind: 'item', id: item.id, name: item.name });
  const openTask = (title: string, when: string, tag: string, taskId?: string): RecordView => ({ kind: 'task', title, when, tag, for: item.name, taskId, search: `&item=${item.id}&items=1` });

  /* ---------- Needs Your Attention ---------- */
  const warranties = warrantiesOf(fresh, item.id);
  const covered = warranties.filter(warrantyActive);
  // The last one to end: nothing to say while another still covers it
  const last = [...(covered.length ? covered : warranties)].sort((a, b) => (warrantyEnd(b)?.getTime() ?? Infinity) - (warrantyEnd(a)?.getTime() ?? Infinity))[0];
  const lastEnd = last && warrantyEnd(last);
  const endsIn = lastEnd ? daysBetween(TODAY, isoOf(lastEnd)) : null;
  const life = /(\d+)(?:\s*[–-]\s*(\d+))?/.exec(item.life);
  const age = item.installed ? ageOf(item.installed) : null;
  const from = life ? Number(life[1]) : null;
  const to = life ? Number(life[2] ?? life[1]) : null;
  const old = age !== null && from !== null && to !== null && age >= from - 1;
  // Lives are wide (10–20 years): only from the middle on is it likely to go soon
  const late = old && age! >= (from! + to!) / 2;
  const paused = (details?.devices ?? []).filter((d) => accountState[d.platform] === 'Paused');
  const missing = [!model && 'model', !item.installed && 'installation date'].filter(Boolean);

  const overdue = mine.filter((t) => t.status === 'Overdue');
  const attention: Attention[] = [
    ...overdue.map((t): Attention => ({ key: t.id, tone: 'danger', icon: 'caution', title: t.title, detail: `Overdue since ${dayLabel(shownDue(t)!)}`, onSnooze: () => setSnoozing(t), go: 'See Task', onGo: () => setRecord(openTask(t.title, `Overdue since ${dayLabel(shownDue(t)!)}`, 'Overdue', t.id)) })),
    ...needing.map(({ id: job, title, need, p }): Attention => ({ quiet: { id: `${job}:${need.id}`, text: `${title}: ${need.text}`, leave: need.leave, now: p.mine.quiet?.[need.id], set: (q) => quietNeed(p, need, q) }, key: isQuiet(p.mine.quiet?.[need.id]) ? `${job}:${need.id}` : job, tone: need.go === 'Get Ready' ? 'info' : 'warning', icon: 'orders', title, detail: need.text, go: need.go, onGo: () => navigate(`${projectPath(job, 'property')}&tab=${need.tab}`) })),
    ...quotes.map((q): Attention => ({
      key: q.id,
      tone: 'warning',
      icon: 'quote',
      quiet: { id: q.id, text: `${q.title}: ${q.asks.map((a) => a.text).join('. ')}`, leave: q.asks[0]?.leave, now: quietWord(q.asks.map((a) => a.now)) && q.asks[0].now, set: (x) => quietQuote(q.id, q.asks, x) },
      title: q.asks.some((a) => a.kind === 'ok') ? `${q.title}: needs your OK` : `${q.title}: ${q.received} ${q.received === 1 ? 'quote' : 'quotes'} to review`,
      detail: [q.low != null && `From $${q.low.toLocaleString('en-US')}`, q.expires && `expires ${q.expires}`].filter(Boolean).join(' · ').replace(/^e/, 'E') || undefined,
      go: 'Review Quotes',
      onGo: () => navigate(quotePath(q.id, 'property')),
    })),
    ...(last && endsIn !== null && covered.length && endsIn <= ENDS_SOON
      ? [{ key: 'warranty', tone: 'warning' as const, icon: 'shield' as const, title: `Warranty ends ${warrantyEnds(last)}`, detail: 'Get anything that’s not right looked at before then.', go: 'See Warranty', onGo: () => onPage(item.id, 'warranty') }]
      : last && endsIn !== null && !covered.length && endsIn > -365
        ? [{ key: 'warranty', tone: 'info' as const, icon: 'shield' as const, title: `Warranty ended ${warrantyEnds(last)}`, detail: 'Repairs aren’t covered now.', go: 'See Warranty', onGo: () => onPage(item.id, 'warranty') }]
        : []),
    ...(old
      ? [{
          key: 'age',
          tone: late ? ('warning' as const) : ('info' as const),
          icon: 'clock' as const,
          title: age! > to! ? 'Past its expected life' : late ? 'Could need replacing soon' : 'Getting close to replacement age',
          detail: `${yearsOld(item.installed)}. Most last ${item.life.replace(/\s*\(Care Library\)$/, '')}.`,
          go: 'Price a New One',
          onGo: () => requestQuotes(`title=${encodeURIComponent(`Replace the ${inWords(item.name)}`)}`),
        }]
      : []),
    ...(paused.length ? [{ key: 'device', tone: 'warning' as const, icon: 'devices' as const, title: `${paused[0].name} is paused`, detail: `Sign in to ${paused[0].platform} again to see its readings.`, go: 'Sign In Again', onGo: () => flow.go('C46') }] : []),
    ...notes.filter((n) => n.popUp).map((n): Attention => ({ key: n.id, tone: 'info', icon: 'notification', title: 'Your note', detail: n.text })),
    ...(missing.length ? [{ key: 'facts', tone: 'info' as const, icon: 'edit' as const, title: `Add the ${missing.join(' and ')}`, detail: 'It helps with parts, warranties and knowing when to replace it.', go: 'Add Details', onGo: () => onPage(item.id) }] : []),
  ]
    // What it works out about the appliance itself: its id has the title, so it comes back when that changes
    .map((a): Attention => {
      const id = `${item.id}:${a.key}:${a.title}`;
      return a.quiet || a.onSnooze ? a : { ...a, quiet: { id, text: a.title === 'Your note' ? `Your note: ${a.detail}` : a.title, now: itemQuiet[id], set: (q) => setItemQuiet(id, q) } };
    })
    .sort((a, b) => TONE_RANK[a.tone] - TONE_RANK[b.tone]);

  /* ---------- Coming Up: open projects, then tasks by date (what's above isn't repeated) ---------- */
  const { jobs } = useOwnerJobs();
  const above = new Set(attention.filter((a) => !isQuiet(a.quiet?.now)).map((a) => a.key));
  const TYPE_ICON: Partial<Record<(typeof mine)[number]['type'], IconName>> = { Reminder: 'notification', 'Follow-up': 'chat' };
  const coming: Coming[] = [
    ...(fresh && !isAddedItem(item) ? [] : jobs)
      .filter((j) => j.item && same(j.item) && !above.has(j.id))
      .map((j): Coming => {
        const now = savedJobNow(j);
        return { key: j.id, icon: j.stage === 'booked' ? 'orders' : 'quote', title: j.title, when: j.stage === 'booked' && now.visit ? now.visit : j.needBy ? `Finish by ${shortIso(j.needBy)}` : j.stage === 'draft' ? 'Not sent yet' : 'Open', status: now.status, tone: now.tone, open: { kind: 'project', job: j, for: item.name } };
      }),
    // A booked visit that isn't one of the plan's tasks
    ...(fresh ? [] : (item.tasks ?? []))
      .filter((t) => !planTaskId(item.name, t.title))
      .map((t): Coming => ({ key: t.title, icon: 'calendar', title: t.title, when: t.meta.replace(/^Due /, ''), status: t.tag, tone: 'info', open: openTask(t.title, t.meta.replace(/^Due /, ''), t.tag) })),
    ...mine
      .filter((t) => t.status !== 'Overdue')
      .sort((a, b) => (shownDue(a) ?? '9').localeCompare(shownDue(b) ?? '9'))
      .map((t): Coming => {
        const when = shownDue(t) ? dayLabel(shownDue(t)!) : 'Someday';
        return { key: t.id, icon: TYPE_ICON[t.type] ?? 'tasks', title: t.title, when, status: t.status, tone: t.tone, open: openTask(t.title, when, t.status, t.id) };
      }),
  ];
  // A visit today is still coming up
  const lastWork = details?.history.find((h) => !h.date.startsWith('Today'));

  /* ---------- the facts ---------- */
  const serial = extras.serial ?? details?.serial ?? item.serial;
  const installed = extras.installedOn ? monthYear(extras.installedOn) : extras.installedOn === '' ? '' : (details?.installed ?? (item.installed ? String(item.installed) : ''));
  const known = (v?: string) => (v && v !== 'Not added' && v !== 'Not known' ? v : <span className="hc-muted">Not added</span>);
  const fact = (label: string, value: ReactNode) => (
    <div>
      <dt className="hc-small hc-muted">{label}</dt>
      <dd className="hc-medium">{value}</dd>
    </div>
  );
  const scale = Math.max(to ?? 0, age ?? 0);
  const at = Math.max(0, ids.indexOf(item.id));

  return (
    <>
      <Flyout
        label={`${item.name}, at a glance`}
        title="Appliance"
        noun="appliance"
        at={at}
        of={Math.max(1, ids.length)}
        onMove={(i) => onGo(ids[i])}
        footer={<Button onClick={() => onPage(item.id)}>Visit Full Page</Button>}
        onClose={onClose}
      >
        <header className="hc-apf-head">
          {extras.photo ? (
            <img className="hc-apf-photo" src={extras.photo} alt={`Your ${inWords(item.name)}`} />
          ) : (
            <span className="hc-apf-icon" aria-hidden>
              <TaskIcon kind={item.icon} />
            </span>
          )}
          <div>
            <h2 className="hc-h4">{item.name}</h2>
            <p className="hc-medium hc-muted">{[[brand, model].filter(Boolean).join(' '), item.where !== 'Not added' && item.where].filter(Boolean).join(' · ') || 'No details added yet'}</p>
          </div>
        </header>

        <NeedsCard key={item.id} items={attention} />

        <Card gap={3} aria-labelledby="hc-apf-about">
          <h3 id="hc-apf-about" className="hc-large-bold">
            Overview
          </h3>
          {age !== null && from !== null && to !== null && (
            <div className="hc-apf-life">
              <div className="hc-apf-life__words">
                <span className="hc-medium-semibold">{yearsOld(item.installed)}</span>
                <span className="hc-small hc-muted">Most last {item.life.replace(/\s*\(Care Library\)$/, '')}</span>
              </div>
              {/* The words above say it; the lighter end is when most need replacing */}
              <div className="hc-apf-life__bar" aria-hidden>
                <span className="hc-apf-life__end" style={{ left: `${(from / scale) * 100}%` }} />
                <span className={`hc-apf-life__age${age >= from ? ' hc-apf-life__age--old' : ''}`} style={{ width: `${Math.max(2, (age / scale) * 100)}%` }} />
              </div>
            </div>
          )}
          <dl className="hc-apf-facts">
            {fact('Brand', known(brand))}
            {fact('Model', known(model))}
            {fact('Installed', known(installed))}
            {fact('Serial', known(serial))}
            {fact('Warranty', known(warrantyLine(warranties)))}
            {fact('Last Work Done', lastWork ? `${lastWork.title} · ${lastWork.date}` : <span className="hc-muted">Nothing logged yet</span>)}
          </dl>
        </Card>

        <Card gap={3} aria-labelledby="hc-apf-coming">
          <h3 id="hc-apf-coming" className="hc-large-bold">
            Coming Up
          </h3>
          {coming.length ? (
            <ul className="hc-apf-list">
              {coming.slice(0, COMING_MAX).map((c) => (
                <li key={c.key}>
                  <button type="button" className="hc-apf-row hc-focus-ring" onClick={() => setRecord(c.open)}>
                    <Icon name={c.icon} size={20} />
                    <span>
                      <span className="hc-medium-semibold">{c.title}</span>
                      <span className="hc-small hc-muted">{c.when}</span>
                    </span>
                    <StatusPill label={c.status} tone={c.tone} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hc-medium hc-muted">{overdue.length ? 'Nothing else is planned.' : 'Nothing is planned yet.'}</p>
          )}
          {coming.length > COMING_MAX && (
            <Button variant="link" size="small" onClick={() => onPage(item.id, 'upcoming')}>
              {`See ${coming.length - COMING_MAX} More`}
            </Button>
          )}
          <div className="hc-apf-actions">
            <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setAdding(true)}>
              Add Project
            </Button>
            <Button variant="secondary" size="small" leadingIcon="quote" onClick={() => requestQuotes()}>
              Request Quotes
            </Button>
          </div>
        </Card>
      </Flyout>
      {/* Beside the flyout, not in it: its arrow keys and Esc stay out of the pop-ups */}
      {record && <RecordDialog record={record} onClose={() => setRecord(null)} />}
      {snoozing && <TaskDialog kind="snooze" task={snoozing} fresh={fresh} onDone={() => setSnoozing(null)} onCancel={() => setSnoozing(null)} />}
      {adding && (
        <AddProjectDialog
          item={item.name}
          onAdded={(job) => navigate(`${projectPath(job, 'property')}&booked=1`)}
          onQuotes={(typed) => (setAdding(false), requestQuotes(typed))}
          onCancel={() => setAdding(false)}
        />
      )}
    </>
  );
}
