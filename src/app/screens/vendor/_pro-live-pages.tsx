import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { dollarsMaybeCents, plural } from '../../format';
import { openConvoDock } from '../../messages/dockStore';
import { ensureQuoteConvo, PRO } from '../../messages/store';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import { propertyAddressNow } from '../../prototype/homeNickname';
import { useVendorAnswers, VendorQuestions } from '../../questions/Questions';
import { adviceFor } from '../homeowner/_quote-advice';
import { shortDay } from '../homeowner/_request-changes';
import { AgreedCard, InterestCard, OutcomeBanner, RankCard, RequestFacts, TopList } from './_pro-live-parts';
import { LiveWork } from './_pro-live-work';
import { sendLiveQuote, type LiveRequest } from './_pro-live';
import { getProPlan, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, setProPlan } from './_pro-signup';
import { useProLink } from './_pro-standing';

/**
 * Review change (requests both sides share, _pro-live.ts): the pro's page for a homeowner's request (V10 ?request=<id>)
 * and the job it becomes (V12 ?job=<id>). One page from the request to the decision: what the homeowner needs and told
 * their agent, their questions to answer, the quote; once it's sent, how interested they look and where it ranks; then
 * what they decided and why. Changing the quote sends it again.
 */

const WARRANTIES: [label: string, months: number][] = [['No warranty', 0], ['30 days labor', 1], ['90 days labor', 3], ['6 months labor', 6], ['1 year parts and labor', 12], ['2 years parts and labor', 24]];
const money = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const amount = (s: string) => Math.max(0, Number(s.replace(/[^0-9.]/g, '')) || 0);
const items = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu, Nov 20" as a day for the calendar */
const toIso = (s?: string) => {
  const m = s?.match(/([A-Z][a-z]{2}) (\d{1,2})/);
  if (!m || !MONTHS.includes(m[1])) return '';
  const month = MONTHS.indexOf(m[1]);
  return `${month < 10 ? 2027 : 2026}-${String(month + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
};

const STATE: Record<LiveRequest['state'], { label: string; tone: 'info' | 'success' | 'warning' | 'neutral' }> = {
  new: { label: 'To quote', tone: 'warning' },
  quoted: { label: 'They’re deciding', tone: 'info' },
  declined: { label: 'Declined', tone: 'neutral' },
  won: { label: 'Won', tone: 'success' },
  lost: { label: 'Not chosen', tone: 'neutral' },
  closed: { label: 'Closed', tone: 'neutral' },
};

export function LiveQuotePage({ r }: { r: LiveRequest }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const link = useProLink();
  const { p, mine } = r;
  const isNew = r.state === 'new';
  const open = isNew || r.state === 'quoted';
  const line = (re: RegExp) => mine.lines.filter((l) => re.test(l.label)).reduce((s, l) => s + l.amount, 0);
  const start = {
    labor: isNew ? '' : String(line(/labor/i) || ''),
    parts: isNew ? '' : String(line(/parts/i) || ''),
    trip: isNew ? '' : String(line(/trip/i) || ''),
    includes: isNew ? '' : mine.includes.join(', '),
    excludes: isNew ? '' : mine.excludes.join(', '),
    day: isNew ? '' : toIso(mine.earliest),
    warranty: isNew ? '' : mine.warranty,
    note: isNew ? '' : (mine.note ?? ''),
  };
  const [v, setV] = useState(start);
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState('');
  const set = (key: keyof typeof start) => (value: string) => setV((x) => ({ ...x, [key]: value }));
  const answers = useVendorAnswers(r.ref, PRO, undefined, { warranty: v.warranty, includes: items(v.includes), excludes: items(v.excludes) });

  const total = amount(v.labor) + amount(v.parts) + amount(v.trip);
  const changed = JSON.stringify(v) !== JSON.stringify(start);
  const canSend = total > 0 && !!v.day && !!v.includes.trim() && !!v.warranty;
  const [low, high] = adviceFor(p.title, p.description).range;
  const send = () => {
    setTried(true);
    if (!canSend) return;
    sendLiveQuote(r, {
      price: total,
      lines: [{ label: 'Trip and diagnosis', amount: amount(v.trip) }, { label: 'Parts and materials', amount: amount(v.parts) }, { label: 'Labor', amount: amount(v.labor) }].filter((l) => l.amount),
      includes: items(v.includes),
      excludes: items(v.excludes),
      earliest: shortDay(v.day),
      warranty: v.warranty,
      warrantyMonths: WARRANTIES.find(([l]) => l === v.warranty)?.[1] ?? mine.warrantyMonths,
      note: v.note.trim() || undefined,
    });
    answers.send();
    // As it was saved, so Send Updated Quote waits for a change
    setV((x) => ({ ...x, labor: String(amount(x.labor) || ''), parts: String(amount(x.parts) || ''), trip: String(amount(x.trip) || ''), includes: items(x.includes).join(', '), excludes: items(x.excludes).join(', '), note: x.note.trim() }));
    setTried(false);
    setDone(isNew ? `Quote sent: ${money(total)}` : 'Updated quote sent');
    window.scrollTo(0, 0);
  };
  const plan = getProPlan();
  const [, redraw] = useState(0);
  useDemoActions([
    ...(isNew
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              const mid = Math.round((low + high) / 2);
              setV({ labor: String(Math.round(mid * 0.5)), parts: String(Math.round(mid * 0.25)), trip: '49', includes: mine.includes.join(', '), excludes: mine.excludes.join(', '), day: '2026-11-20', warranty: '6 months labor', note: 'We’ll text you 30 minutes before we arrive.' });
            },
          },
        ]
      : []),
    { label: plan === 'pro' ? 'Show Free Plan' : 'Show Pro Plan', onClick: () => (setProPlan(plan === 'pro' ? 'free' : 'pro'), redraw((n) => n + 1)) },
  ]);

  const requests = link('V09', `request=${r.id}`);
  const message = () => {
    const { chatId, convoId } = ensureQuoteConvo(PRO, r.ref, p.title, []);
    openConvoDock(chatId, convoId, 'pro');
  };
  const missing = (bad: boolean, text: string) => (tried && bad ? text : undefined);
  const number = (key: 'labor' | 'parts' | 'trip', label: string) => <Input label={label} required={key === 'labor'} type="number" placeholder="$0" value={v[key]} onValueChange={set(key)} disabled={!open} error={key === 'labor' ? missing(!total, 'Enter a price.') : undefined} />;

  const requestCard = (
    <ProCard title="The Request" aside={<span className="hc-small hc-muted">{r.ref}</span>}>
      <RequestFacts r={r} booked={r.state === 'won'} />
    </ProCard>
  );
  const questionsCard = answers.list.length > 0 && (
    <ProCard title="Their Questions" aside={<StatusPill label={answers.left ? `${answers.left} to answer` : 'All answered'} tone={answers.left ? 'warning' : 'success'} />}>
      <p className="hc-small hc-muted">{isNew ? 'Your answers go with your quote.' : 'Your answers are on your quote.'} The homeowner compares every vendor’s side by side.</p>
      <VendorQuestions form={answers} disabled={!open} hideSend={isNew || changed} />
    </ProCard>
  );
  const quoteCard = (
    <ProCard title={isNew ? 'Your Quote' : open ? 'Change Your Quote' : 'Your Quote'} aside={<span className="hc-large-bold">{money(total)}</span>}>
      {isNew && <p className="hc-small hc-muted">Jobs like this usually cost {money(low)}–{money(high)} nearby.</p>}
      <div className="hc-live-form">
        {number('labor', 'Labor')}
        {number('parts', 'Parts and Materials')}
        {number('trip', 'Trip Fee')}
      </div>
      <Input label="What’s Included" required placeholder={`e.g. ${mine.includes.join(', ')}`} value={v.includes} onValueChange={set('includes')} disabled={!open} error={missing(!v.includes.trim(), 'Say what the price covers.')} helper="Separate each with a comma" />
      <Input label="Not Included" placeholder={`e.g. ${mine.excludes.join(', ')}`} value={v.excludes} onValueChange={set('excludes')} disabled={!open} />
      <div className="hc-live-form hc-live-form--two">
        {open ? <DatePicker label="Earliest Visit" required value={v.day} onValueChange={set('day')} error={missing(!v.day, 'Choose a day.')} /> : <Input label="Earliest Visit" required value={mine.earliest ?? 'Not given'} disabled />}
        <Select label="Warranty" required placeholder={v.warranty ? '' : 'Choose…'} options={[...new Set([...WARRANTIES.map(([l]) => l), ...(v.warranty ? [v.warranty] : [])])].map((l) => ({ value: l, label: l }))} value={v.warranty} onValueChange={set('warranty')} disabled={!open} error={missing(!v.warranty, 'Choose a warranty.')} />
      </div>
      <Input label="Note to the Homeowner" type="multiline" rows={2} placeholder="Anything that sets you apart" value={v.note} onValueChange={set('note')} disabled={!open} />
      {open && (
        <p className="hc-small hc-muted">
          Your fee if you win and complete it: {dollarsMaybeCents(Math.round((total - amount(v.trip)) * (plan === 'pro' ? 2.5 : 5)) / 100)} ({plan === 'pro' ? '2.5% on Pro' : '5% on Free'}, not on the trip fee). The homeowner never sees it.
        </p>
      )}
      {isNew && answers.left > 0 && <p className="hc-small">{plural(answers.left, 'question')} still to answer. You can send without, but they compare the answers.</p>}
    </ProCard>
  );
  const sentCards = !isNew && r.state !== 'closed' && (
    <>
      <OutcomeBanner r={r} onOpenJob={() => navigate(link('V12', `job=${r.id}`))} />
      {r.state === 'quoted' && (
        <div className="hc-live-pair">
          <InterestCard r={r} />
          <RankCard r={r} />
        </div>
      )}
    </>
  );
  const sendLabel = isNew ? 'Send Quote' : 'Send Updated Quote';
  const body = (
    <>
      {done && (
        <Banner tone="success" title={done} onClose={() => setDone('')}>
          The homeowner sees it in their list of quotes now. You’ll hear here what they decide.
        </Banner>
      )}
      {r.state === 'closed' && <OutcomeBanner r={r} onOpenJob={() => {}} />}
      {sentCards}
      {isNew && requestCard}
      {questionsCard}
      {quoteCard}
      {!isNew && requestCard}
    </>
  );
  const pill = <StatusPill label={r.behind ? 'Asked to improve' : STATE[r.state].label} tone={r.behind ? 'warning' : STATE[r.state].tone} />;
  if (mobile)
    return (
      <ProAppMobilePage active="requests" appTitle="Quote" onBack={() => navigate(requests)} bottom={open ? <BottomActions primaryLabel={sendLabel} primaryDisabled={!isNew && !changed} onPrimary={send} secondaryLabel="Message" onSecondary={message} /> : undefined}>
        <h1 className="hc-h4">{p.title}</h1>
        <div>
          {pill} <span className="hc-small hc-muted">{r.area}</span>
        </div>
        {body}
      </ProAppMobilePage>
    );
  return (
    <ProAppWebPage
      active="requests"
      title={p.title}
      subtitle={`${r.area} · ${r.ref} · ${isNew ? `quote due ${p.quotesDue ?? 'soon'}` : mine.price ? `you quoted ${money(mine.price)}` : 'not quoted'}`}
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Quote" />}
      actions={
        <>
          {pill}
          {(open || r.state === 'won') && (
            <Button variant="secondary" leadingIcon="chat" onClick={message}>
              Message
            </Button>
          )}
          {open && (
            <Button disabled={!isNew && !changed} onClick={send}>
              {sendLabel}
            </Button>
          )}
        </>
      }
    >
      {body}
    </ProAppWebPage>
  );
}

/** The job a won request becomes: everything from the quote, carried over */
export function LiveJobPage({ r }: { r: LiveRequest }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const link = useProLink();
  const { p, mine } = r;
  const jobs = link('V11');
  const message = () => {
    const { chatId, convoId } = ensureQuoteConvo(PRO, r.ref, p.title, [], { project: p.ref });
    openConvoDock(chatId, convoId, 'pro');
  };
  const body = (
    <>
      <ProCard title="The Job" aside={<StatusPill label={p.status} tone={p.tone} />}>
        <ProKeyValues
          rows={[
            { key: 'Property', value: propertyAddressNow() },
            { key: 'Visit', value: p.visit?.when ?? 'Not set yet' },
            { key: 'Price as quoted', value: money(mine.price ?? 0) },
            ...(p.total !== mine.price ? [{ key: 'With approved changes', value: money(p.total) }] : []),
            { key: 'Payment', value: p.stage === 'done' ? 'Signed off' : p.stage === 'disputed' ? 'Frozen until it’s fixed' : 'Held by HouseCue until they sign off' },
            { key: 'Warranty you gave', value: mine.warranty },
          ]}
        />
        {p.priorities.length > 0 && (
          <div>
            <p className="hc-small hc-muted">What matters most to them</p>
            <TopList priorities={p.priorities} />
          </div>
        )}
      </ProCard>
      <LiveWork r={r} />
      <AgreedCard r={r} />
      <ProCard title="What You Quoted">
        <p className="hc-medium">Included: {mine.includes.join(', ')}.{mine.excludes.length ? ` Not included: ${mine.excludes.join(', ')}.` : ''}</p>
      </ProCard>
      <ProCard title="What They Told You">
        <RequestFacts r={r} booked />
      </ProCard>
    </>
  );
  const quote = () => navigate(link('V10', `request=${r.id}`));
  if (mobile)
    return (
      <ProAppMobilePage active="jobs" appTitle="Job" onBack={() => navigate(jobs)} bottom={<BottomActions primaryLabel="Message" onPrimary={message} secondaryLabel="See Your Quote" onSecondary={quote} />}>
        <h1 className="hc-h4">{p.title}</h1>
        {body}
      </ProAppMobilePage>
    );
  return (
    <ProAppWebPage
      active="jobs"
      title={p.title}
      subtitle={`Project ${p.ref} · from quote ${r.ref}`}
      breadcrumb={<ConsoleBreadcrumb parent="Jobs" parentTo={jobs} current={p.title} />}
      actions={
        <>
          <Button variant="secondary" onClick={quote}>
            See Your Quote
          </Button>
          <Button leadingIcon="chat" onClick={message}>
            Message
          </Button>
        </>
      }
    >
      {body}
    </ProAppWebPage>
  );
}
