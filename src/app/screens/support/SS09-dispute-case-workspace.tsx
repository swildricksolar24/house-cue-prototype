import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { RadioList, RowLink, SupportPage, supportPath, useCrumb } from './_console';
import { DISPUTES, disputeById, setMark, useSupportState, type DisputeCase } from './_support-data';
import './SS09-dispute-case-workspace.css';

type Rec = 'uphold' | 'reverse' | 'modify';
const REC_LABEL: Record<Rec, string> = { uphold: 'Uphold the AI ruling', reverse: 'Reverse it', modify: 'Modify it' };

/**
 * SS09 Dispute case workspace — Figma web 214:2810 (J3 Support, SW8, SW9). An appeal of the AI ruling on job J-19004:
 * the ruling and the appeal statement, both sides' evidence, then your recommendation, reasoning and the funds. Admin
 * gives the final ruling (AD09 in the admin console).
 * Review changes (redesign):
 * - From the Disputes nav (no ?case=) the page is the Disputes list, a table like Jobs: the job, pro, metro, stage,
 *   amount and last update, with filter chips (Needs you, Waiting, Closed) whose counts count the rows. Figma draws one
 *   appeal; three more disputes at other stages (AI reviewing, appeal window open, closed) fill the list. Warranty
 *   claims (SS17), the other case list, is in its header.
 * - A case (?case=): tiles for the money (disputed, AI ruling, appeal fee), "How it got here" (the dispute's events and
 *   the homeowner's statement), both sides' evidence in one card, then your recommendation with Send to admin in the
 *   card (Figma: a side column, Send to admin in the header). Only an appeal waiting for senior review asks for a
 *   recommendation; the other stages say what happens next.
 * - Send to admin needs a recommendation and your reasoning (both start blank; Support Demo on the helper menu fills
 *   them, as drawn: Modify it); the case then shows With admin in the list. Ask for evidence says when it's due.
 */
export default function DisputeCaseWorkspace(_: ScreenProps) {
  const [params] = useSearchParams();
  const found = disputeById(params.get('case'));
  return found ? <CaseView key={found.id} c={found} /> : <DisputesList />;
}

const FILTERS = ['All', 'Needs you', 'Waiting', 'Closed'] as const;
type Filter = (typeof FILTERS)[number];

/** A case's row after what you did this visit (an appeal sent to admin waits on them) */
function useDisputeRows() {
  const state = useSupportState();
  return DISPUTES.map((d) =>
    d.stage === 'appeal' && state.marks[`dispute:${d.id}`] ? { ...d, status: 'With admin', tone: 'info' as const, sent: true } : { ...d, sent: false },
  );
}
const group = (d: DisputeCase & { sent: boolean }): Filter =>
  d.stage === 'closed' ? 'Closed' : d.stage === 'appeal' && !d.sent ? 'Needs you' : 'Waiting';

function DisputesList() {
  const rows = useDisputeRows();
  const [filter, setFilter] = useState<Filter>('All');
  const matches = (d: (typeof rows)[number], f: Filter) => f === 'All' || group(d) === f;
  const shown = rows.filter((d) => matches(d, filter));

  return (
    <SupportPage
      active="disputes"
      breadcrumb={useCrumb('Disputes')}
      title="Disputes"
      subtitle="The AI rules first; appeals come to senior review, and an admin gives the final ruling"
      actions={
        <Button variant="secondary" to={supportPath('SS17', '?from=disputes')}>
          Warranty claims
        </Button>
      }
    >
      <ChipGroup aria-label="Filter disputes">
        {FILTERS.map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f} · {rows.filter((d) => matches(d, f)).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-ss09-table">
          <thead>
            <tr>
              <th scope="col">Dispute</th>
              <th scope="col">Pro</th>
              <th scope="col">Metro</th>
              <th scope="col">Stage</th>
              <th scope="col">Amount</th>
              <th scope="col">Updated</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d.id}>
                <th scope="row">
                  <RowLink to={supportPath('SS09', `?case=${d.id}&from=disputes`)}>
                    <span className="hc-ss09-job">
                      <span>{d.work}</span>
                      <span className="hc-small hc-muted">{d.id}</span>
                    </span>
                  </RowLink>
                </th>
                <td>{d.pro}</td>
                <td>{d.metro}</td>
                <td>
                  <StatusPill label={d.status} tone={d.tone} />
                </td>
                <td>{d.amount}</td>
                <td>{d.updated}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={6} className="hc-muted">
                  No disputes match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SupportPage>
  );
}

function EvidenceSide({ who, e }: { who: string; e: DisputeCase['evidence']['homeowner'] }) {
  const thumbs = e.photos + (e.video ? 1 : 0);
  return (
    <div className="hc-ss09-side">
      <h3 className="hc-medium-semibold">{who}</h3>
      {thumbs > 0 && (
        <div className="hc-ss09-evidence" aria-label={e.summary}>
          {Array.from({ length: e.photos }, (_, i) => (
            <span key={i} />
          ))}
          {e.video && <span className="hc-ss09-evidence--video" />}
        </div>
      )}
      <p className="hc-medium">{e.summary}</p>
      <p className="hc-small hc-muted">{e.more}</p>
    </div>
  );
}

function CaseView({ c }: { c: DisputeCase }) {
  const state = useSupportState();
  const sent = state.marks[`dispute:${c.id}`];
  const [rec, setRec] = useState<Rec | ''>('');
  const [reasoning, setReasoning] = useState('');
  const [asked, setAsked] = useState(false);
  const deciding = c.stage === 'appeal';

  useDemoActions(
    !deciding || sent
      ? []
      : [
          {
            label: 'Support Demo',
            onClick: () => {
              setRec('modify');
              setReasoning('Both photos show the same blockage point the vendor cleared, so the fix didn’t hold. A free return visit puts it right.');
            },
          },
        ],
  );

  return (
    <SupportPage
      active="disputes"
      breadcrumb={useCrumb('Dispute case workspace')}
      title={c.title}
      subtitle={c.subtitle}
      actions={
        <>
          {c.job && (
            <Button variant="secondary" to={supportPath('SS08', `?job=${c.id}&from=dispute&case=${c.id}`)}>
              Job timeline
            </Button>
          )}
          {c.stage !== 'closed' && (
            <Button variant="secondary" disabled={asked || !!sent} onClick={() => setAsked(true)}>
              Ask for evidence
            </Button>
          )}
        </>
      }
    >
      {asked && !sent && (
        <Banner tone="info" onClose={() => setAsked(false)}>
          Asked the homeowner and the vendor for more evidence. It’s due in 48 hours; the case waits until then.
        </Banner>
      )}
      <div className="hc-support__grid3">
        {c.tiles.map((t) => (
          <StatTile key={t.label} label={t.label} value={t.value} meta={t.meta} />
        ))}
      </div>

      <Card gap={4}>
        <h2 className="hc-large-bold">How it got here</h2>
        <ol className="hc-ss09-events">
          {c.events.map((e) => (
            <TimelineStep key={e.title} state={e.state} title={e.title} meta={e.meta} />
          ))}
        </ol>
        <blockquote className="hc-ss09-quote">
          <p className="hc-medium">“{c.statement}”</p>
          <span className="hc-small hc-muted">{deciding ? 'Appeal statement' : 'Homeowner’s statement'}</span>
        </blockquote>
      </Card>

      <Card gap={4}>
        <h2 className="hc-large-bold">Evidence</h2>
        <div className="hc-ss09-sides">
          <EvidenceSide who="Homeowner" e={c.evidence.homeowner} />
          <EvidenceSide who="Vendor" e={c.evidence.vendor} />
        </div>
      </Card>

      {deciding ? (
        <Card gap={4} className="hc-ss09-decision">
          {sent && (
            <Banner tone="success" title="Sent to admin">
              Your recommendation ({REC_LABEL[sent.split('|')[0] as Rec].toLowerCase()}) is with an admin, who gives the final ruling on AD09.
            </Banner>
          )}
          <RadioList
            legend="Your recommendation" required
            name="ss09-rec"
            value={sent ? (sent.split('|')[0] as Rec) : rec}
            onChange={setRec}
            disabled={!!sent}
            options={[
              { value: 'uphold', label: REC_LABEL.uphold },
              { value: 'reverse', label: REC_LABEL.reverse },
              { value: 'modify', label: REC_LABEL.modify, hint: 'Fix visit at no charge, plus $60 refund' },
            ]}
          />
          <Input
            label="Reasoning" required
            type="multiline"
            placeholder="Both photos show the same blockage point…"
            value={sent ? sent.split('|')[1] : reasoning}
            onValueChange={setReasoning}
            disabled={!!sent}
          />
          <div className="hc-ss09-send">
            <p className="hc-small hc-muted">Admin gives the final ruling on AD09. If it’s upheld, even in part, the $250 fee is refunded.</p>
            {!sent && (
              <Button disabled={!rec || !reasoning.trim()} onClick={() => setMark(`dispute:${c.id}`, `${rec}|${reasoning.trim()}`)}>
                Send to admin
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card gap={2}>
          <h2 className="hc-large-bold">{c.stage === 'closed' ? 'Outcome' : 'What happens next'}</h2>
          <p className="hc-medium">{c.next}</p>
        </Card>
      )}
    </SupportPage>
  );
}
