import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { homeTimesText, quotesDueText } from './_owner-jobs';
import { homeItemsFor } from './_items';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import type { ExplainerKey } from '../../explainers';
import { openConvoDock } from '../../messages/dockStore';
import { ensureQuoteConvo, PARTIES, registerParty } from '../../messages/store';
import { vendorId } from '../../questions/store';
import { propertyAddressNow } from '../../prototype/homeNickname';
import { screenPath } from '../../prototype/journeys';
import { isNewUser } from '../../prototype/newUser';
import { ExplainedTitle } from '../../shells/Explainer';
import { homeTab, propertiesPath } from './_home-links';
import { proDetails, projectMoney as money, type HistoryEvent, type Project, type ProjectQuote } from './_project-data';
import type { ProjectEdit } from './_project-edits';
import type { Quiet } from './_quiet';
import { SnoozeChoices } from './_quiet-ui';
import { readExtras } from './_task-attachments';
import { PriorityMark } from './_task-fields';
import { applianceLink, dayLabel, linkLine, linkPlace } from './_tasks';
import './_project-page.css';
import './_request-quotes.css';

/*
 * Review change (quotes and projects are separate): what the quote page (_quote-page.tsx) and the project page
 * (_project-page.tsx) share, so the two look and work alike: where each was opened from, the strip at the top, the stepper,
 * the Next Step card, what it's about, what HouseCue checked, the history, and the Agent's pick. Not a screen.
 */

/* ---------------- Where it was opened from ---------------- */

type Crumb = { label: string; to: string };
export type Origin = { parent: string; parentTo: string; trail: Crumb[]; nav: 'house' | 'jobs' | 'quotes' | 'home' | 'plan' };

/** For the breadcrumb and the menu; `quote`: a quote request sits under Quotes, a project under Projects */
export function recordOrigin(params: URLSearchParams, taskTitle: string | undefined, quote: boolean): Origin {
  // Made from a task, opened from Tasks or the task: Tasks / <task> / Q-####
  if (params.get('from') === 'plan') {
    const task = params.get('task');
    return { parent: 'Tasks', parentTo: screenPath('C11'), nav: 'plan', trail: task && taskTitle ? [{ label: taskTitle, to: `${screenPath('C12')}?task=${task}` }] : [] };
  }
  if (params.get('from') === 'property')
    return {
      parent: 'Properties',
      parentTo: propertiesPath(),
      nav: 'house',
      trail: [{ label: propertyAddressNow(), to: homeTab('property') }, quote ? { label: 'Quotes', to: homeTab('jobs', '&view=quotes') } : { label: 'Projects', to: homeTab('jobs') }],
    };
  if (params.get('from') === 'home') return { parent: 'Dashboard', parentTo: screenPath('C08'), nav: 'home', trail: [] };
  return quote ? { parent: 'Quotes', parentTo: `${screenPath('C40')}?view=quotes`, nav: 'quotes', trail: [] } : { parent: 'Projects', parentTo: screenPath('C40'), nav: 'jobs', trail: [] };
}

export type From = 'property' | 'jobs' | 'home' | 'plan';
/** A project's page address, opened from a list (from: where the list is) */
export const projectPath = (id: string, from: From) => `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(id)}&from=${from}`;
/** A quote request's page address; it stays readable (view=quote) once its vendor is chosen */
export const quotePath = (id: string, from: From, tab?: string) => `${projectPath(id, from)}&via=quotes&view=quote${tab ? `&tab=${tab}` : ''}`;

/** From a quote to its project or back, keeping where it was opened from (its property, the Dashboard, its task) */
export function switchTo(params: URLSearchParams, page: 'quote' | 'project', extra: Record<string, string> = {}) {
  const next = new URLSearchParams(params);
  for (const k of ['tab', 'view', 'via', 'booked']) next.delete(k);
  if (page === 'quote') (next.set('via', 'quotes'), next.set('view', 'quote'));
  Object.entries(extra).forEach(([k, v]) => next.set(k, v));
  return { search: next.toString() };
}

/** The project or request with what you changed in Edit on top */
export function withEdit(raw: Project, edit?: ProjectEdit): Project {
  if (!edit) return raw;
  const r = edit.request;
  const mine = (n: number, id: string, label: string, video?: boolean) => Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, label: `Your ${label} ${i + 1}`, phase: 'Reported' as const, by: 'You', video }));
  return {
    ...raw,
    title: edit.title || raw.title,
    description: edit.description ?? raw.description,
    room: edit.room !== undefined ? edit.room || '—' : raw.room,
    category: edit.category || raw.category,
    priority: edit.priority ?? raw.priority,
    // '' is one you took off
    needBy: edit.needBy !== undefined ? edit.needBy || undefined : raw.needBy,
    budget: edit.budget !== undefined ? edit.budget || undefined : raw.budget,
    extras: edit.extras ?? raw.extras,
    priorities: r?.priorities ?? raw.priorities,
    links: (r?.links as Project['links'] | undefined) ?? raw.links,
    visitNotes: r?.visitNotes !== undefined ? r.visitNotes || undefined : raw.visitNotes,
    selfRun: r?.agent !== undefined ? !r.agent : raw.selfRun,
    quotesDue: r?.quoteWindow !== undefined ? quotesDueText({ quoteWindow: r.quoteWindow, quoteWithin: r.quoteWithin }) : raw.quotesDue,
    photos: r?.photos ? [...mine(r.photos.length, 'r', 'photo'), ...mine(r.video ? 1 : 0, 'rv', 'video', true), ...raw.photos.filter((ph) => ph.phase !== 'Reported' || ph.id === 'mine')] : raw.photos,
    homeTimes: edit.homeTimes !== undefined ? homeTimesText(edit.homeTimes) : raw.homeTimes,
  };
}

/* ---------------- Small helpers ---------------- */

/** The appliance a sample quote or project is about, from where it is: "Kitchen · disposal" is the Garbage Disposal, "Bedroom ·
 *  AC" the AC / Heat Pump ('' when it's only a room) */
export const quoteAppliance = (p: Pick<Project, 'room'>) => {
  const places = p.room.split(' · ').map((x) => x.trim().toLowerCase()).filter((x) => x && x !== '—');
  const items = homeItemsFor(isNewUser('homeowner'));
  return (items.find((i) => places.includes(i.name.toLowerCase())) ?? items.find((i) => places.some((x) => i.name.toLowerCase().split(' / ').some((n) => n === x || n.endsWith(` ${x}`)))))?.name ?? '';
};
/** Review change (rooms): what it's linked to; a sample with no links of its own is linked to that appliance */
export const linksShown = (p: Pick<Project, 'room' | 'links'>): Project['links'] => {
  const about = p.links.length ? undefined : applianceLink(quoteAppliance(p), isNewUser('homeowner'));
  return about ? [about] : p.links;
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Z0-9]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu, Nov 20" → a number to sort by (soonest first); "Today" and "Tomorrow" first */
export const whenRank = (s?: string) => {
  if (!s) return Infinity;
  if (/today/i.test(s)) return 0;
  if (/tomorrow/i.test(s)) return 1;
  const m = s.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* (\d{1,2})/);
  return m ? MONTHS.indexOf(m[1]) * 40 + Number(m[2]) + (MONTHS.indexOf(m[1]) < 10 ? 500 : 0) : 900;
};

/** The pro's id in Messages (registered the first time you message a pro not in the sample) */
export function partyFor(name: string, trade: string): string {
  const id = vendorId(name);
  if (!PARTIES[id]) registerParty(id, { name, role: 'pro', sub: `${trade} · Phoenix` });
  return id;
}
/** Opens the pro's one conversation about this: started on the quote, it carries on in the project */
export function messagePro(p: Project, pro: string, trade: string, question?: string) {
  const id = partyFor(pro, trade);
  const { chatId, convoId } = ensureQuoteConvo(
    id,
    p.quoteRef ?? p.ref,
    p.title,
    [{ from: id, text: question ? `Happy to answer any questions about the ${p.title.toLowerCase()}.` : `Hi! This is about the ${p.title.toLowerCase()} (${p.isQuote ? p.quoteRef : p.ref}).` }],
    !p.isQuote && p.pro?.name === pro ? { project: p.ref } : undefined,
  );
  openConvoDock(chatId, convoId);
}

/** What to look out for on a quote; positive ones are reassuring, the rest are worth a question */
type Check = { text: string; tone: 'good' | 'warn' | 'bad' };
export function checksFor(q: ProjectQuote, median: number): Check[] {
  const out: Check[] = [];
  // What HouseCue checked is its own row; these are what that means for you
  if (!q.trust.complaints) out.push({ text: 'Ask about the open complaint before you choose', tone: 'bad' });
  if (!q.inNetwork) out.push({ text: 'You’d pay them directly, without HouseCue’s hold or guarantee', tone: 'bad' });
  if (q.trust.background === 'running') out.push({ text: 'You can choose them once the background check clears', tone: 'warn' });
  if (!q.trust.insurance && q.inNetwork) out.push({ text: 'Ask for their insurance certificate', tone: 'warn' });
  if (q.price && median && q.price > median * 1.2) out.push({ text: `${Math.round((q.price / median - 1) * 100)}% above the middle quote`, tone: 'warn' });
  if (q.price && median && q.price < median * 0.8) out.push({ text: 'Much lower than the rest: ask what’s left out', tone: 'warn' });
  if (q.revisedFrom) out.push({ text: `Lowered from ${money(q.revisedFrom)} after your questions`, tone: 'good' });
  if (q.jobsWithYou) out.push({ text: `Has done ${q.jobsWithYou} job${q.jobsWithYou === 1 ? '' : 's'} for you`, tone: 'good' });
  return out;
}
/** The Agent's pick: checked and trusted first, then rating, warranty, price and how soon. Review change: what
 *  you put in order (Request Quotes, What Matters Most) counts for more, the first the most and any after your top 3 a
 *  little, and comes first in why */
const FACTOR_WEIGHTS = [45, 30, 15, 8, 6, 4, 2];
export function agentPick(quotes: ProjectQuote[], priorities: string[] = []): { pick: ProjectQuote; why: string[]; /** Every quote, the best first */ order: ProjectQuote[] } | null {
  const ready = quotes.filter((q) => q.price && (q.status === 'in' || q.status === 'chosen'));
  if (!ready.length) return null;
  const prices = ready.map((q) => q.price!);
  const [lo, hi] = [Math.min(...prices), Math.max(...prices)];
  // How well a quote does on each thing you can put first, 0 to 1
  const ranks = [...new Set(ready.map((q) => whenRank(q.earliest)))].sort((a, b) => a - b);
  const checked = (q: ProjectQuote) => q.trust.license && q.trust.insurance && q.trust.background === 'clear';
  const longest = Math.max(...ready.map((q) => q.warrantyMonths));
  const bestRated = Math.max(...ready.map((q) => q.rating ?? 0));
  const tierScore = (q: ProjectQuote) => (q.tier === 'Preferred' ? 1 : q.tier === 'Approved' ? 0.5 : 0);
  const fit: Record<string, (q: ProjectQuote) => number> = {
    Price: (q) => (hi > lo ? (hi - q.price!) / (hi - lo) : 1),
    'Quality of Work': (q) => (tierScore(q) + ((q.rating ?? 4) - 4)) / 2,
    Warranty: (q) => q.warrantyMonths / longest,
    Timeline: (q) => (ranks.length > 1 ? 1 - ranks.indexOf(whenRank(q.earliest)) / (ranks.length - 1) : 1),
    Responsiveness: tierScore,
    'Reviews and Experience': (q) => ((q.rating ?? 4) - 4) * 0.7 + Math.min(1, (q.reviews ?? 0) / 300) * 0.3,
    'Licensed and Insured': (q) => (checked(q) ? 1 : 0),
  };
  const score = (q: ProjectQuote) =>
    priorities.reduce((sum, f, i) => sum + (fit[f]?.(q) ?? 0) * (FACTOR_WEIGHTS[i] ?? 0), 0) +
    (q.rating ?? 4) * 20 +
    (q.trust.license && q.trust.insurance && q.trust.background === 'clear' && q.trust.complaints ? 25 : -20) +
    (q.inNetwork ? 10 : -25) +
    q.warrantyMonths +
    (hi > lo ? ((hi - q.price!) / (hi - lo)) * 18 : 0) +
    q.jobsWithYou * 4 -
    Math.min(whenRank(q.earliest), 900) / 100;
  const order = [...ready].sort((a, b) => score(b) - score(a));
  const pick = order[0];
  const reasons: [factor: string, text: string][] = [];
  if (checked(pick)) reasons.push(['Licensed and Insured', 'licensed, insured and background-checked']);
  if (pick.rating && pick.rating >= bestRated) reasons.push(['Reviews and Experience', `the best rated (★ ${pick.rating} from ${pick.reviews} reviews)`]);
  if (pick.warrantyMonths >= longest) reasons.push(['Warranty', `the longest warranty (${pick.warranty})`]);
  if (priorities.includes('Timeline') && whenRank(pick.earliest) === ranks[0]) reasons.push(['Timeline', `the soonest visit (${pick.earliest})`]);
  if (priorities.includes('Responsiveness') && pick.tier === 'Preferred') reasons.push(['Responsiveness', 'quick to reply (usually within an hour)']);
  if (priorities.includes('Quality of Work') && pick.tier === 'Preferred') reasons.push(['Quality of Work', 'a HouseCue Preferred pro, for the quality of their work']);
  if (pick.price === lo) reasons.push(['Price', 'the lowest price']);
  else reasons.push(['', `${money(pick.price! - lo)} more than the lowest, for the checks and warranty`]);
  if (pick.jobsWithYou) reasons.push(['', `they’ve worked for you before`]);
  const rank = (f: string) => (priorities.includes(f) ? priorities.indexOf(f) : 9);
  const why = [...reasons].sort((a, b) => rank(a[0]) - rank(b[0])).map(([, text]) => text);
  return { pick, why, order };
}

/** Visit times to offer, from the pro's earliest day */
export const slotsFor = (q: ProjectQuote) => {
  const day = q.earliest ?? 'Mon, Nov 24';
  return /\d\s*(–|AM|PM)/.test(day) ? [day, 'Mon, Nov 24, 9–11 AM', 'Tue, Nov 25, 1–3 PM'] : [`${day}, 8–10 AM`, `${day}, 1–3 PM`, 'Tue, Nov 25, 9–11 AM'];
};

/* ---------------- The top of the page ---------------- */

export type StripItem = [icon: IconName, label: string, value: string, sub?: string, /** Changed right here: what its pencil says and does */ change?: { label: string; onClick: () => void }];
export function Strip({ items, mobile }: { items: StripItem[]; mobile: boolean }) {
  return (
    <ul className={mobile ? 'hc-proj-strip hc-proj-strip--mobile' : 'hc-proj-strip'} aria-label="At a glance">
      {items.map(([icon, label, value, sub, change]) => (
        <li key={label} className="hc-proj-strip__item">
          <span className="hc-proj-strip__icon" aria-hidden>
            <Icon name={icon} size={20} />
          </span>
          <span className="hc-proj-strip__text">
            <span className="hc-small hc-muted">{label}</span>
            <span className={change ? 'hc-medium-semibold hc-proj-strip__value' : 'hc-medium-semibold'}>
              {value}
              {change && <Button variant="tertiary" size="small" icon="edit" aria-label={change.label} title={change.label} className="hc-proj-pencil" onClick={change.onClick} />}
            </span>
            {sub && <span className="hc-small hc-muted">{sub}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** `at`: the step it's on; `finished`: that step is done too */
export function Steps({ label, steps, at, finished, mobile }: { label: string; steps: { name: string; sub?: string }[]; at: number; finished: boolean; mobile: boolean }) {
  return (
    <ol className="hc-proj-steps" aria-label={label}>
      {steps.map((s, i) => {
        const state = i < at || (i === at && finished) ? 'done' : i === at ? 'current' : 'upcoming';
        return (
          <li key={s.name} className={`hc-proj-step hc-proj-step--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="hc-proj-step__dot" aria-hidden>
              {state === 'done' ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span className="hc-proj-step__text">
              <span className={state === 'upcoming' ? 'hc-small' : 'hc-small-bold'}>{s.name}</span>
              {s.sub && !mobile && <span className="hc-small hc-muted">{s.sub}</span>}
            </span>
            <span className="hc-visually-hidden">{state === 'done' ? ' (done)' : state === 'current' ? ' (now)' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

export type NextButton = { label: string; onClick: () => void };
export type Next = { /** The ask it's about (Need.id): it can be snoozed or ignored */ ask?: string; icon: IconName; title: string; body: ReactNode; main?: NextButton; second?: NextButton; tone: 'action' | 'wait' | 'done' | 'problem' };
/** The one thing to do now. On the phone the main button is the page's bottom button, so the card leaves it out. `onClose` adds an ×; `quiet`, for
 *  something it asks of you, a clock to snooze it, and the × ignores it (_quiet.ts).
 *  The buttons sit beside the text, move under it as it narrows, then stack. */
export function NextCard({ next, mobile, hideSecond, onClose, quiet }: { next: Next; mobile: boolean; hideSecond?: boolean; onClose?: () => void; quiet?: (q: Quiet) => void }) {
  const [snoozing, setSnoozing] = useState(false);
  const closable = !!(onClose || quiet);
  const second = hideSecond ? undefined : next.second;
  return (
    <div className="hc-proj-next-wrap">
    <section className={`hc-proj-next hc-proj-next--${next.tone}${closable ? ' hc-proj-next--closable' : ''}${quiet ? ' hc-proj-next--quiet' : ''}`} aria-labelledby="hc-proj-next-title">
      <span className="hc-proj-next__icon" aria-hidden>
        <Icon name={next.icon} size={24} />
      </span>
      <div className="hc-proj-next__text">
        <p className="hc-small-bold hc-proj-next__eyebrow">{next.tone === 'action' ? 'Your next step' : next.tone === 'problem' ? 'Needs attention' : next.tone === 'done' ? 'Finished' : 'What’s happening'}</p>
        <h2 id="hc-proj-next-title" className="hc-large-bold">
          {next.title}
        </h2>
        {next.body && <p className="hc-medium">{next.body}</p>}
      </div>
      {((next.main && !mobile) || second) && (
        <div className="hc-proj-next__actions">
          {next.main && !mobile && <Button onClick={next.main.onClick}>{next.main.label}</Button>}
          {second && (
            <Button variant="secondary" onClick={second.onClick}>
              {second.label}
            </Button>
          )}
        </div>
      )}
      {quiet && snoozing && (
        <div className="hc-proj-next__snooze">
          <SnoozeChoices onPick={quiet} />
        </div>
      )}
      {closable && (
        <div className="hc-proj-next__close">
          {quiet && <Button variant="tertiary" size="small" icon="clock" aria-label="Snooze this" title="Snooze" aria-expanded={snoozing} onClick={() => setSnoozing((x) => !x)} />}
          <Button variant="tertiary" size="small" icon="close-small" aria-label={quiet ? 'Ignore this' : 'Close this step'} title={quiet ? 'Ignore' : 'Close'} onClick={() => (quiet ? quiet({}) : onClose?.())} />
        </div>
      )}
    </section>
    </div>
  );
}

/* ---------------- Cards ---------------- */

export function Field({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'hc-proj-field hc-proj-field--wide' : 'hc-proj-field'}>
      <dt className="hc-small hc-muted">{label}</dt>
      <dd className="hc-medium">{value}</dd>
    </div>
  );
}

/** How to reach a pro, as links; `given` is all we have for one you recommended (a phone or an email) */
export function ContactFields({ name, given, children }: { name: string; given?: string; /** A short field to sit beside the phone */ children?: ReactNode }) {
  const d = proDetails(name);
  const phone = given === undefined ? d.phone : given.includes('@') ? '' : given;
  const email = given === undefined ? d.email : given.includes('@') ? given : '';
  return (
    <>
      {phone && <Field label="Phone" value={<a className="hc-proj-link" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>} />}
      {children}
      {given === undefined && (
        <Field
          wide
          label="Website"
          value={
            <a className="hc-proj-link" href={`https://${d.website}`} target="_blank" rel="noreferrer">
              {d.website} ↗
            </a>
          }
        />
      )}
      {email && <Field wide label="Email" value={<a className="hc-proj-link" href={`mailto:${email}`}>{email}</a>} />}
    </>
  );
}

/** What it's about: the problem, where, how soon, the agent's note and your photos (and more fields, as children) */
export function AboutCard({ p, title, explainer, number, extras, mobile }: { p: Project; title: string; explainer: ExplainerKey; number: string; extras?: string; mobile: boolean }) {
  const navigate = useNavigate();
  const mine = readExtras(extras ?? p.extras);
  const reported = p.photos.filter((ph) => ph.phase === 'Reported');
  const links = linksShown(p);
  // Where it is, unless its links already say it (the appliance, and the room it's in)
  const said = links.flatMap((l) => [l.title, linkPlace(l)]);
  const where = p.room !== '—' && !p.room.split(' · ').every((x) => said.includes(x)) && p.room;
  return (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-about">
      <div className="hc-proj-card-head">
        <ExplainedTitle k={explainer}>
          <h2 id="hc-proj-about" className="hc-large-bold">
            {title}
          </h2>
        </ExplainedTitle>
        <span className="hc-small hc-muted">{number}</span>
      </div>
      <dl className="hc-proj-fields">
        <Field label="What’s wrong or wanted" value={p.description} wide />
        {where && <Field label="Where" value={where} />}
        <Field label="Kind of work" value={p.category} />
        <Field
          label="Priority"
          value={
            <span className="hc-proj-priority">
              <PriorityMark priority={p.priority} decorative /> {p.priority}
            </span>
          }
        />
        <Field label="Reported" value={p.reported} />
        {p.needBy && <Field label="Want Project Completed By" value={dayLabel(p.needBy, true)} />}
        <Field label="Property" value={propertyAddressNow()} />
        {p.homeTimes.length > 0 && <Field label="When You’re Home" value={p.homeTimes.map((h) => <span key={h} className="hc-rq-home">{h}</span>)} />}
        {p.priorities.length > 0 && (
          <Field
            wide
            label={p.outside ? 'What Matters Most' : 'What Matters Most · Vendors See This'}
            value={
              <ol className="hc-rq-top">
                {p.priorities.map((f, i) => (
                  <li key={f}>
                    <span className="hc-rq-rank" aria-hidden>
                      {i + 1}
                    </span>
                    {f}
                  </li>
                ))}
              </ol>
            }
          />
        )}
        {links.length > 0 && (
          <Field
            wide
            label="Linked To"
            value={
              <span className="hc-rq-links">
                {links.map((l) => (
                  <Button key={`${l.kind}:${l.id}`} variant="link" onClick={() => navigate(l.to)}>
                    {linkLine(l)}
                  </Button>
                ))}
              </span>
            }
          />
        )}
        {p.facts.map((f) => (
          <Field key={f.id} label={f.q} value={f.a} />
        ))}
        {p.visitNotes && <Field label="Before They Visit" value={p.visitNotes} wide />}
        {mine.notes.trim() && <Field label="Notes" value={mine.notes} wide />}
      </dl>
      {p.triage && (
        <div className="hc-proj-agent">
          <Icon name="agent" size={20} />
          <p className="hc-medium">
            <strong>Your agent: </strong>
            {p.triage}
          </p>
        </div>
      )}
      {(reported.length > 0 || mine.attachments.length > 0) && (
        <div className="hc-proj-thumbs" aria-label="Your photos">
          {reported.map((ph) => (
            <figure key={ph.id} className="hc-proj-thumb">
              <ImagePlaceholder label={ph.label} height={72} />
            </figure>
          ))}
          {mine.attachments.map((a) => (
            <span key={a.id} className="hc-small hc-proj-file-chip">
              <Icon name="document" size={16} /> {a.name}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

/** What HouseCue checked about a pro */
export function TrustRow({ trust: t, inNetwork, held = true }: { trust: ProjectQuote['trust']; inNetwork: boolean; /** false: you still pay them directly (they just joined) */ held?: boolean }) {
  return (
    <ul className="hc-proj-trust" aria-label="What HouseCue checked">
      {(
        [
          [t.license, t.license ? `Licensed · ${t.licenseNo}` : 'No licence on file'],
          [t.insurance, t.insurance ? `Insured · ${t.insuranceNote}` : `Insurance: ${t.insuranceNote ?? 'not verified'}`],
          [t.background === 'clear', t.background === 'clear' ? 'Background-checked' : t.background === 'running' ? 'Background check running' : 'Not background-checked'],
          [t.complaints, t.complaints ? 'No open complaints' : 'Open ROC complaint'],
          [inNetwork, inNetwork ? (held ? 'On HouseCue: paid through your hold' : 'On HouseCue') : 'Not on HouseCue'],
        ] as [boolean, string][]
      ).map(([ok, text]) => (
        <li key={text} className={ok ? 'hc-proj-trust__ok' : 'hc-proj-trust__warn'}>
          <Icon name={ok ? 'success' : 'warning'} size={16} />
          <span className="hc-small">{text}</span>
        </li>
      ))}
    </ul>
  );
}

const HISTORY_ICON: Record<HistoryEvent['kind'], IconName> = { request: 'tasks', quote: 'quote', booking: 'calendar', work: 'checklist', money: 'dollar-sign', note: 'agent', message: 'chat' };
export function HistoryRow({ h }: { h: HistoryEvent }) {
  return (
    <li>
      <span className={`hc-proj-history__icon hc-proj-history__icon--${h.kind}`} aria-hidden>
        <Icon name={HISTORY_ICON[h.kind]} size={16} />
      </span>
      <div>
        <p className="hc-medium-semibold">{h.title}</p>
        {h.detail && <p className="hc-small">{h.detail}</p>}
        {h.words && <p className="hc-small hc-proj-history__words">“{h.words}”</p>}
        <p className="hc-small hc-muted">
          {h.date}
          {h.by ? ` · ${h.by}` : ''}
        </p>
      </div>
    </li>
  );
}
export function HistoryCard({ events, title, mobile }: { events: HistoryEvent[]; title: string; mobile: boolean }) {
  return (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-hist">
      <h2 id="hc-proj-hist" className="hc-large-bold">
        {title}
      </h2>
      <ol className="hc-proj-history">
        {events.map((h) => (
          <HistoryRow key={h.id} h={h} />
        ))}
      </ol>
    </Card>
  );
}

export type ActionRow = { label: string; icon: IconName; onClick: () => void; danger?: boolean };
export function ActionsCard({ main, rows }: { main?: NextButton; rows: ActionRow[] }) {
  return (
    <Card padding="large" gap={3} aria-labelledby="hc-proj-actions" className="hc-proj-actions-card">
      <h2 id="hc-proj-actions" className="hc-large-bold">
        Actions
      </h2>
      {main && (
        <Button fullWidth onClick={main.onClick}>
          {main.label}
        </Button>
      )}
      <ul className="hc-proj-actions">
        {rows.filter((r) => r.label !== main?.label).map((r) => (
          <li key={r.label}>
            <button type="button" className={['hc-proj-actions__row hc-focus-ring', r.danger && 'hc-proj-actions__row--danger'].filter(Boolean).join(' ')} onClick={r.onClick}>
              <Icon name={r.icon} size={20} />
              <span className="hc-medium">{r.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
