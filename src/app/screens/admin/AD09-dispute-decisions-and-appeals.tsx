import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { supportPath } from '../support/_console';
import { useSupportState } from '../support/_support-data';
import { AdminPage, adminPath, RowLink, useAdminCrumb } from './_admin';
import './AD09-dispute-decisions-and-appeals.css';

type Ruling = 'uphold' | 'reverse' | 'modify';
type AppealType = 'dispute' | 'removal' | 'standing';

const TYPES: { key: AppealType; label: string }[] = [
  { key: 'dispute', label: 'Dispute appeals' },
  { key: 'removal', label: 'Removal and rejection appeals' },
  { key: 'standing', label: 'Standing appeals (homeowners)' },
];

/** What a ruling does: the line on the option card, the two Funds-style rows, and the status it leaves */
type Outcome = { label: string; hint?: string; word: string; kv: [string, string][]; status: string };

type Appeal = {
  id: string;
  type: AppealType;
  /** The list's Case cell: what it's about, and the muted line under it */
  what: string;
  line: string;
  party: string;
  metro: string;
  amount: string;
  updated: string;
  title: string;
  /** The subtitle, given the senior's recommendation */
  subtitle: (rec: Ruling) => string;
  /** The case card's first line (the ruling being appealed) */
  ruled: string;
  /** The senior's recommendation (Figma's own when support hasn't sent one) and the detail of each recommendation */
  rec: Ruling;
  recText: string;
  recDetail: Record<Ruling, string>;
  records: { title: string; meta: string; to?: string }[];
  outcomes: Record<Ruling, Outcome>;
  /** Admin Demo's reason */
  demoReason: string;
  /** Ruled before this visit */
  ruledBefore?: { ruling: Ruling; reason: string; on: string };
};

const DISPUTE_FEE = 'Upheld or partly upheld: $250 refunded';

/*
 * The appeals waiting on an admin. J-19004 and J-20412 are the support console's disputes (SS09: same job, pro, metro
 * and amounts); the other three are invented so the chips' counts (3 · 1 · 1) are real.
 */
const APPEALS: Appeal[] = [
  {
    id: 'J-19004',
    type: 'dispute',
    what: 'Drain clearing',
    line: 'J-19004 · homeowner appeal',
    party: 'Copperwick Pipe Co.',
    metro: 'Tucson',
    amount: '$650 held',
    updated: 'Nov 17',
    title: 'Final ruling · job J-19004 · drain clearing',
    subtitle: (rec) => `Homeowner appeal · senior recommended: ${rec} · disputed $650 · fee $250 paid`,
    ruled: 'AI ruling: partial refund of $120 from the hold.',
    rec: 'modify',
    recText: 'Both photos show the same blockage point.',
    recDetail: {
      uphold: 'Keep the partial refund of $120.',
      reverse: 'Refund the full $650 from the hold.',
      modify: 'A fix visit at no charge plus a $60 refund.',
    },
    records: [
      { title: 'Evidence', meta: 'Homeowner 2 photos, 1 video · vendor 3 photos, invoice, terms' },
      { title: 'Full case', meta: 'Open SS09 workspace', to: supportPath('SS09', '?case=J-19004') },
    ],
    outcomes: {
      uphold: {
        label: 'Uphold the AI ruling',
        word: 'upheld the AI ruling',
        kv: [
          ['Funds', '$120 refunded from hold · $530 released to the vendor'],
          ['Appeal fee', 'Not upheld: $250 kept'],
        ],
        status: 'Ruled · upheld',
      },
      reverse: {
        label: 'Reverse it',
        word: 'reversed the AI ruling',
        kv: [
          ['Funds', '$650 refunded from hold'],
          ['Appeal fee', DISPUTE_FEE],
        ],
        status: 'Ruled · reversed',
      },
      modify: {
        label: 'Modify it',
        hint: 'Fix visit + $60 refund from the hold',
        word: 'modified the AI ruling',
        kv: [
          ['Funds', '$60 refunded from hold · rest released after fix'],
          ['Appeal fee', DISPUTE_FEE],
        ],
        status: 'Ruled · modified',
      },
    },
    demoReason: 'The blockage returned at the same point within a week, so the first visit didn’t fix it. A free return visit and $60 back from the hold puts it right.',
  },
  {
    id: 'J-20291',
    type: 'dispute',
    what: 'Breaker replacement',
    line: 'J-20291 · vendor appeal',
    party: 'Mesquite Electric',
    metro: 'Phoenix',
    amount: '$380 held',
    updated: 'Nov 16',
    title: 'Final ruling · job J-20291 · breaker replacement',
    subtitle: (rec) => `Vendor appeal · senior recommended: ${rec} · disputed $380 · fee waived (under $500)`,
    ruled: 'AI ruling: full refund of $380 from the hold.',
    rec: 'modify',
    recText: 'The new breaker tests fine; the trips come from a dryer outlet the homeowner asked them not to open.',
    recDetail: {
      uphold: 'Keep the full refund of $380.',
      reverse: 'Release the $380 to the vendor.',
      modify: 'Split it: $190 back to the homeowner, $190 to the vendor.',
    },
    records: [
      { title: 'Evidence', meta: 'Homeowner 1 video · vendor 2 photos, test readings, invoice' },
      { title: 'Full case', meta: 'AI ruling Nov 9 · vendor appealed Nov 12 · senior review Nov 16' },
    ],
    outcomes: {
      uphold: {
        label: 'Uphold the AI ruling',
        word: 'upheld the AI ruling',
        kv: [
          ['Funds', '$380 refunded from hold'],
          ['Appeal fee', 'Waived (under $500)'],
        ],
        status: 'Ruled · upheld',
      },
      reverse: {
        label: 'Reverse it',
        word: 'reversed the AI ruling',
        kv: [
          ['Funds', '$380 released to the vendor'],
          ['Appeal fee', 'Waived (under $500)'],
        ],
        status: 'Ruled · reversed',
      },
      modify: {
        label: 'Modify it',
        hint: '$190 refunded · $190 released to the vendor',
        word: 'modified the AI ruling',
        kv: [
          ['Funds', '$190 refunded from hold · $190 released to the vendor'],
          ['Appeal fee', 'Waived (under $500)'],
        ],
        status: 'Ruled · modified',
      },
    },
    demoReason: 'The breaker the vendor fitted tests fine, but the trips started the same day. Splitting the hold is fair while the outlet is checked.',
  },
  {
    id: 'J-20412',
    type: 'dispute',
    what: 'Roof leak repair',
    line: 'J-20412 · homeowner appeal',
    party: 'Monsoon Roofing',
    metro: 'Tucson',
    amount: '$900 paid out',
    updated: 'Oct 30',
    title: 'Final ruling · job J-20412 · roof leak repair',
    subtitle: (rec) => `Homeowner appeal · senior recommended: ${rec} · disputed $900 · fee $250 paid`,
    ruled: 'AI ruling: the vendor keeps the $900.',
    rec: 'uphold',
    recText: 'The leak is in another part of the roof.',
    recDetail: {
      uphold: 'The vendor keeps the $900.',
      reverse: 'Refund the full $900 from the hold.',
      modify: 'A return visit at no charge.',
    },
    records: [
      { title: 'Evidence', meta: 'Homeowner 3 photos · vendor 4 photos, 1 video, invoice, roof diagram' },
      { title: 'Full case', meta: 'Open SS09 workspace', to: supportPath('SS09', '?case=J-20412') },
    ],
    outcomes: {
      uphold: {
        label: 'Uphold the AI ruling',
        word: 'upheld the AI ruling',
        kv: [
          ['Funds', '$900 released to the vendor (paid out Oct 31)'],
          ['Appeal fee', 'Not upheld: $250 kept'],
        ],
        status: 'Ruled · upheld',
      },
      reverse: { label: 'Reverse it', word: 'reversed the AI ruling', kv: [['Funds', '$900 refunded from hold'], ['Appeal fee', DISPUTE_FEE]], status: 'Ruled · reversed' },
      modify: { label: 'Modify it', hint: 'Return visit at no charge', word: 'modified the AI ruling', kv: [['Funds', 'Released after the return visit'], ['Appeal fee', DISPUTE_FEE]], status: 'Ruled · modified' },
    },
    demoReason: '',
    ruledBefore: { ruling: 'uphold', reason: 'The vendor’s photos show the repaired section dry; the new leak is over the garage, another part of the roof.', on: 'Oct 30' },
  },
  {
    id: 'A-3108',
    type: 'removal',
    what: 'Removed from the network',
    line: 'A-3108 · vendor appeal',
    party: 'Sabino Canyon Painting',
    metro: 'Tucson',
    amount: '—',
    updated: 'Nov 14',
    title: 'Final ruling · removal appeal · Sabino Canyon Painting',
    subtitle: (rec) => `Vendor appeal · senior recommended: ${rec} · removed Nov 4 for 3 no-shows in 30 days`,
    ruled: 'Removed Nov 4: 3 no-shows in 30 days (trust and safety proposal, confirmed by an admin).',
    rec: 'modify',
    recText: 'Two of the three “no-shows” were the homeowner moving the visit by phone; the call log shows both calls.',
    recDetail: {
      uphold: 'Keep the removal.',
      reverse: 'Reinstate with a clean record.',
      modify: 'Reinstate on a 30-day probation.',
    },
    records: [
      { title: 'Evidence', meta: 'Vendor call log, 2 texts · homeowners 3 no-show reports' },
      { title: 'Full case', meta: 'Proposal Nov 2 · removed Nov 4 · appealed Nov 6' },
    ],
    outcomes: {
      uphold: {
        label: 'Uphold the removal',
        word: 'upheld the removal',
        kv: [
          ['Account', 'Stays removed · may reapply May 2027'],
          ['Held funds', 'Paid for completed work'],
        ],
        status: 'Ruled · removal stands',
      },
      reverse: {
        label: 'Reverse it',
        word: 'reversed the removal',
        kv: [
          ['Account', 'Reinstated today · record cleared'],
          ['Held funds', 'Released on the usual schedule'],
        ],
        status: 'Ruled · reinstated',
      },
      modify: {
        label: 'Modify it',
        hint: 'Reinstate on a 30-day probation',
        word: 'reinstated on probation',
        kv: [
          ['Account', 'Reinstated · 30-day probation'],
          ['Record', 'One no-show stays on record'],
        ],
        status: 'Ruled · probation',
      },
    },
    demoReason: 'The call log shows the homeowner moved two of the visits. One no-show stands, so a probation fits better than a removal.',
  },
  {
    id: 'A-3112',
    type: 'standing',
    what: 'Booking paused',
    line: 'A-3112 · homeowner appeal',
    party: 'Homeowner',
    metro: 'Phoenix',
    amount: '$147 trip fees',
    updated: 'Nov 12',
    title: 'Final ruling · standing appeal · homeowner, Phoenix',
    subtitle: (rec) => `Homeowner appeal · senior recommended: ${rec} · booking paused Nov 3 after 3 no-access visits`,
    ruled: 'Booking paused Nov 3: 3 no-access visits in 60 days ($147 in trip fees charged).',
    rec: 'reverse',
    recText: 'They were in hospital in October; a relative missed two of the visits. Discharge papers attached.',
    recDetail: {
      uphold: 'Keep the pause.',
      reverse: 'Lift the pause now.',
      modify: 'Lift it, with a deposit on the next 2 bookings.',
    },
    records: [
      { title: 'Evidence', meta: 'Homeowner discharge papers · vendors 3 arrival photos' },
      { title: 'Full case', meta: '3 no-access visits Sep 20 – Oct 28 · paused Nov 3 · appealed Nov 5' },
    ],
    outcomes: {
      uphold: {
        label: 'Keep the restriction',
        word: 'kept the pause',
        kv: [
          ['Bookings', 'Paused · review again Feb 3, 2027'],
          ['Trip fees', '$147 stay charged'],
        ],
        status: 'Ruled · paused',
      },
      reverse: {
        label: 'Lift it',
        word: 'lifted the pause',
        kv: [
          ['Bookings', 'Open again today'],
          ['Trip fees', '$147 stay charged (vendors came out)'],
        ],
        status: 'Ruled · lifted',
      },
      modify: {
        label: 'Modify it',
        hint: 'Lift it, with a deposit on the next 2 bookings',
        word: 'lifted the pause with deposits',
        kv: [
          ['Bookings', 'Open again · deposit on the next 2'],
          ['Trip fees', '$147 stay charged'],
        ],
        status: 'Ruled · lifted with deposits',
      },
    },
    demoReason: 'The hospital stay explains the missed visits and there were none before September. Lifting the pause; the trip fees stay because the pros came out.',
  },
];

/* ---------------- What the admin did on this visit (session only) ---------------- */

type Decision = { ruling?: Ruling; reason?: string; fraud?: boolean };
const KEY = 'hc-admin-appeals';
const signal = createSignal();
const readState = () => loadJson<Record<string, Decision>>('session', KEY, {});
function setDecision(id: string, change: Partial<Decision>) {
  const s = readState();
  saveJson('session', KEY, { ...s, [id]: { ...s[id], ...change } });
  signal.emit();
}
function useDecisions() {
  signal.useChanges();
  return readState();
}

/** The senior's recommendation and reasoning: for J-19004 the one support sent from SS09, else Figma's */
function useRec(a: Appeal): { rec: Ruling; text: string } {
  const sent = useSupportState().marks[`dispute:${a.id}`];
  if (sent) {
    const [rec, reasoning] = sent.split('|');
    if (rec === 'uphold' || rec === 'reverse' || rec === 'modify') return { rec, text: reasoning ?? '' };
  }
  return { rec: a.rec, text: a.recText };
}

/** A case's ruling, from this visit or from before it */
const rulingOf = (a: Appeal, d: Decision | undefined) => (d?.ruling ? { ruling: d.ruling, reason: d.reason ?? '' } : a.ruledBefore);

function statusOf(a: Appeal, d: Decision | undefined): { label: string; tone: StatusTone; group: 'needs' | 'fraud' | 'ruled' } {
  const r = rulingOf(a, d);
  if (r) return { label: a.outcomes[r.ruling].status, tone: 'success', group: 'ruled' };
  if (d?.fraud) return { label: 'With fraud review', tone: 'warning', group: 'fraud' };
  return { label: 'Needs your ruling', tone: 'info', group: 'needs' };
}

/**
 * AD09 Dispute decisions and appeals — Figma web 215:2087 (J4 Admin). The final ruling on an appeal: the senior agent
 * recommends (support console, SS09 Send to admin), the admin rules. Nav: Disputes.
 * Review change (redesign for the ~726px content column): from the Disputes nav (no ?case=) the page is the list of
 * appeals, a table like support's Disputes list (case with its ID and who appealed under it, party with the metro under
 * it, status, amount with the last update under it), with Figma's three chips (Dispute appeals · 3, Removal and rejection appeals · 1,
 * Standing appeals (homeowners) · 1) plus All as filters; their counts count the rows. Tiles above count what needs your
 * ruling, what's with fraud review and what's ruled. Figma draws the one case (J-19004); a case opens with ?case=.
 * Review change: J-19004 and J-20412 are support's disputes (same pro, metro and amounts as SS09; J-20412 was ruled
 * Oct 30, as SS09's history says). A vendor dispute appeal, a removal appeal and a homeowner standing appeal are invented
 * so the chips' counts are real; each has its own three rulings in the same pattern.
 * Review change: a case is Figma's two columns stacked: the Case card (AI ruling, senior recommendation, Evidence, Full
 * case), then Your ruling with the three option cards across (Figma: a 460px column, cards stacked). The chips stay on
 * the list only. Full case opens support's SS09 workspace for the support disputes (as Figma's line says); the others
 * say where the case has been.
 * Review change: the senior recommendation is the one support sent from SS09 (mark dispute:J-19004 = rec|reasoning),
 * in the subtitle and the Case card; until support sends one, Figma's copy (modify) shows.
 * Review change (actions): the ruling and the reason both start blank (Admin Demo on the helper menu picks the ruling
 * Figma draws, Modify it for J-19004, and fills a reason that fits it). Issue final ruling needs both, every time (Figma's note asks for a reason only
 * when you differ; the reason is what both sides see). Funds and Appeal fee follow the option picked. Issuing it shows a
 * banner, locks the card and sets the case's status in the list (Ruled · modified …). Send to fraud review marks the
 * case With fraud review, with a link to the Fraud queue (AD26) and Take it back; you can still rule on it.
 */
export default function DisputeDecisionsAndAppeals(_: ScreenProps) {
  const [params] = useSearchParams();
  const found = APPEALS.find((a) => a.id === params.get('case'));
  return found ? <CaseView key={found.id} a={found} /> : <AppealsList />;
}

function AppealsList() {
  const decisions = useDecisions();
  const [filter, setFilter] = useState<AppealType | 'all'>('all');
  const rows = APPEALS.map((a) => ({ a, s: statusOf(a, decisions[a.id]) }));
  const shown = rows.filter((r) => filter === 'all' || r.a.type === filter);
  const count = (g: 'needs' | 'fraud' | 'ruled') => rows.filter((r) => r.s.group === g).length;

  return (
    <AdminPage
      active="disputes"
      breadcrumb={useAdminCrumb('Dispute decisions and appeals')}
      title="Dispute decisions and appeals"
      subtitle="Senior review recommends; you give the final ruling that both sides see"
    >
      <div className="hc-support__grid3">
        <StatTile label="Need your ruling" value={String(count('needs'))} meta="Senior review done" />
        <StatTile label="With fraud review" value={String(count('fraud'))} meta="Sent from a case" />
        <StatTile label="Ruled" value={String(count('ruled'))} meta="Final, both sides told" />
      </div>
      <ChipGroup aria-label="Filter appeals">
        <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>
          All · {rows.length}
        </Chip>
        {TYPES.map((t) => (
          <Chip key={t.key} selected={filter === t.key} onClick={() => setFilter(t.key)}>
            {t.label} · {rows.filter((r) => r.a.type === t.key).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Case</th>
              <th scope="col">Party</th>
              <th scope="col">Status</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ a, s }) => (
              <tr key={a.id}>
                <th scope="row">
                  <RowLink to={adminPath('AD09', `?case=${a.id}&from=disputes`)}>
                    <span className="hc-admin-cell">
                      <span>{a.what}</span>
                      <span className="hc-small hc-muted">{a.line}</span>
                    </span>
                  </RowLink>
                </th>
                <td>
                  <span className="hc-admin-cell">
                    <span>{a.party}</span>
                    <span className="hc-small hc-muted">{a.metro}</span>
                  </span>
                </td>
                <td>
                  <StatusPill label={s.label} tone={s.tone} />
                </td>
                <td className="hc-admin-nowrap">
                  <span className="hc-admin-cell">
                    <span>{a.amount}</span>
                    <span className="hc-small hc-muted">Updated {a.updated}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}

function CaseView({ a }: { a: Appeal }) {
  const decisions = useDecisions();
  const d = decisions[a.id];
  const { rec, text } = useRec(a);
  const done = rulingOf(a, d);
  const [ruling, setRuling] = useState<Ruling | ''>('');
  const [reason, setReason] = useState('');
  const [justRuled, setJustRuled] = useState(false);
  const picked = done?.ruling ?? ruling;
  const outcome = picked ? a.outcomes[picked] : null;

  useDemoActions(
    done
      ? []
      : [
          {
            label: 'Admin Demo',
            onClick: () => {
              setRuling(a.rec);
              setReason(a.demoReason);
            },
          },
        ],
  );

  const issue = () => {
    if (!ruling || !reason.trim()) return;
    setDecision(a.id, { ruling, reason: reason.trim() });
    setJustRuled(true);
  };

  return (
    <AdminPage
      active="disputes"
      breadcrumb={useAdminCrumb('Final ruling')}
      title={a.title}
      subtitle={a.subtitle(rec)}
      actions={
        <Button variant="secondary" disabled={!!done || !!d?.fraud} onClick={() => setDecision(a.id, { fraud: true })}>
          Send to fraud review
        </Button>
      }
    >
      {done && (
        <Banner tone="success" title={justRuled ? 'Final ruling issued' : `Ruled${a.ruledBefore && !d?.ruling ? ` ${a.ruledBefore.on}` : ''}`}>
          {d?.ruling ? 'You' : 'An admin'} {a.outcomes[done.ruling].word}. {a.outcomes[done.ruling].kv.map(([k, v]) => `${k}: ${v}`).join(' · ')}.
          Both sides are told, with the reason below.
        </Banner>
      )}
      {d?.fraud && !done && (
        <Banner tone="warning" title="With fraud review">
          Trust and safety checks this case for a pattern; you can still rule on it.{' '}
          <Link to={adminPath('AD26', `?from=dispute&case=${a.id}`)}>Open the fraud queue</Link>
          {' · '}
          <button type="button" className="hc-ad09-inline" onClick={() => setDecision(a.id, { fraud: false })}>
            Take it back
          </button>
        </Banner>
      )}

      <Card gap={2}>
        <h2 className="hc-large-bold">Case</h2>
        <p className="hc-medium">{a.ruled}</p>
        <p className="hc-medium">
          Senior recommendation: {rec}. {a.recDetail[rec]} {text}
        </p>
        <ul className="hc-support-records hc-ad09-records">
          {a.records.map((r) => (
            <li key={r.title} className="hc-support-record">
              <span className="hc-support-record__icon" aria-hidden>
                <Icon name="check" size={16} />
              </span>
              <span className="hc-support-record__text">
                {r.to ? <Link to={r.to}>{r.title}</Link> : <span className="hc-medium-semibold">{r.title}</span>}
                <span className="hc-small hc-muted">{r.meta}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card gap={3}>
        <h2 className="hc-large-bold" id="hc-ad09-ruling">
          Your ruling
          {!done && <RequiredMark />}
        </h2>
        <div className="hc-support__grid3 hc-ad09-options" role="radiogroup" aria-labelledby="hc-ad09-ruling">
          {(['uphold', 'reverse', 'modify'] as Ruling[]).map((r) => (
            <OptionCard
              key={r}
              title={a.outcomes[r].label}
              description={a.outcomes[r].hint}
              selected={picked === r}
              disabled={!!done}
              onClick={() => setRuling(r)}
            />
          ))}
        </div>
        <Input
          label="Reason both sides will see" required
          type="multiline"
          placeholder="The blockage returned at the same point within a week…"
          value={done ? done.reason : reason}
          onValueChange={setReason}
          disabled={!!done}
        />
        <dl className="hc-support-kv">
          {(outcome?.kv ?? [['Funds', 'Pick a ruling to see where the money goes']]).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {!done && (
          <div className="hc-ad09-issue">
            <p className="hc-small hc-muted">A reason is required when you differ from the recommendation.</p>
            <Button disabled={!ruling || !reason.trim()} onClick={issue}>
              Issue final ruling
            </Button>
          </div>
        )}
      </Card>
    </AdminPage>
  );
}
