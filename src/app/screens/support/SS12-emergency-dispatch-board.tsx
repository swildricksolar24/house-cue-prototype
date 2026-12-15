import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { SelectRowButton, SupportPage, supportPath, useCrumb } from './_console';

type Emergency = {
  id: string;
  title: string;
  metro: 'Phoenix';
  open: string;
  contacted: number;
  accepted: number;
  vendor?: string;
  eta?: string;
  surcharge?: string;
  /** The homeowner asked for a person */
  help: boolean;
  /** Search widened to out-of-network pros */
  widened: boolean;
};

const EMERGENCIES: Emergency[] = [
  { id: 'burst', title: 'Burst pipe', metro: 'Phoenix', open: '14 min', contacted: 9, accepted: 0, help: true, widened: false },
  {
    id: 'ac',
    title: 'No AC, 104°F',
    metro: 'Phoenix',
    open: '6 min',
    contacted: 5,
    accepted: 1,
    vendor: 'Desert Peak Cooling',
    eta: '25 min',
    surcharge: '$120',
    help: false,
    widened: true,
  },
  { id: 'gas', title: 'Gas smell (safety steps sent)', metro: 'Phoenix', open: '3 min', contacted: 4, accepted: 0, help: false, widened: false },
];

/**
 * SS12 Emergency dispatch board — Figma web 214:971 (J3 Support, SW23). Open emergencies in Phoenix, how the agent's
 * outreach is going, and the one where the homeowner asked for a person. Support never dispatches by hand: it can join
 * the homeowner's thread (only when they asked), widen the search and send shutoff steps.
 * - Review change: the tiles and the Phoenix chip count the rows (Widened to out-of-network: the AC job, whose pro charges
 *   the $120 surcharge); a row picks the emergency shown under the table (Figma shows the help-requested one).
 * - If the kill switch halts outreach: Kill-switch script opens the macro (SS13, Figma branch "Kill-switch script").
 */
export default function EmergencyDispatchBoard(_: ScreenProps) {
  const [rows, setRows] = useState(EMERGENCIES);
  const [picked, setPicked] = useState('burst');
  const [joined, setJoined] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const current = rows.find((r) => r.id === picked)!;
  const change = (patch: Partial<Emergency>) => setRows((rs) => rs.map((r) => (r.id === picked ? { ...r, ...patch } : r)));

  return (
    <SupportPage
      active="queue"
      breadcrumb={useCrumb('Emergency dispatch board')}
      title="Emergency dispatch board"
      subtitle="Phoenix · support joins only when the homeowner asks for a person · Tucson after beta exit"
    >
      <div className="hc-support__tiles">
        <StatTile label="Open emergencies" value={rows.length} />
        <StatTile label="Help requested" value={rows.filter((r) => r.help).length} />
        <StatTile label="Median time to accept" value="6 min" />
        <StatTile label="Widened to out-of-network" value={rows.filter((r) => r.widened).length} />
      </div>
      <ChipGroup>
        <Chip selected>Phoenix {rows.filter((r) => r.metro === 'Phoenix').length}</Chip>
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table">
          <thead>
            <tr>
              <th scope="col">Emergency</th>
              <th scope="col">Metro</th>
              <th scope="col">Open</th>
              <th scope="col">Agent outreach</th>
              <th scope="col">Accepted vendor</th>
              <th scope="col">ETA</th>
              <th scope="col">Surcharge</th>
              <th scope="col">Help</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={r.id === picked ? 'is-current' : undefined}>
                <th scope="row">
                  <SelectRowButton
                    onClick={() => {
                      setPicked(r.id);
                      setNote(null);
                    }}
                  >
                    {r.title}
                  </SelectRowButton>
                </th>
                <td>{r.metro}</td>
                <td>{r.open}</td>
                <td>
                  {r.contacted} contacted{r.vendor ? '' : ` · ${r.accepted} accepted`}
                  {r.widened && !r.vendor ? ' · widened' : ''}
                </td>
                <td>{r.vendor ?? '—'}</td>
                <td>{r.eta ?? '—'}</td>
                <td>{r.surcharge ?? '—'}</td>
                <td>
                  {joined.includes(r.id) ? (
                    <StatusPill label="Joined" tone="success" />
                  ) : r.help ? (
                    <StatusPill label="Requested" tone="danger" />
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="hc-support__cols">
        <Card className="hc-support__col" gap={3}>
          <h2 className="hc-large-bold">
            {current.title}
            {current.help ? ' · help requested' : ''}
          </h2>
          {note && (
            <Banner tone="success" onClose={() => setNote(null)}>
              {note}
            </Banner>
          )}
          <div className="hc-support-actions">
            <Button
              disabled={!current.help || joined.includes(current.id)}
              title={current.help ? undefined : 'Support joins only when the homeowner asks for a person'}
              onClick={() => {
                setJoined((j) => [...j, current.id]);
                setNote('You joined the homeowner’s thread. The agent keeps looking for a pro.');
              }}
            >
              {joined.includes(current.id) ? 'Joined' : 'Join homeowner thread'}
            </Button>
            <Button
              variant="secondary"
              disabled={current.widened || !!current.vendor}
              onClick={() => {
                change({ widened: true, contacted: current.contacted + 4 });
                setNote('Search widened: 4 more pros, out-of-network included. The homeowner accepts any surcharge in the app first.');
              }}
            >
              Widen search
            </Button>
            <Button
              variant="secondary"
              onClick={() => setNote(`Shutoff steps sent in the homeowner’s thread for “${current.title}”.`)}
            >
              Send shutoff steps
            </Button>
          </div>
          <p className="hc-small hc-muted">
            Widening adds radius and out-of-network vendors through the web form, never Unqualified vendors. The homeowner
            accepts any surcharge in the app before dispatch.
          </p>
        </Card>
        <Card className="hc-support__side" gap={2}>
          <h2 className="hc-large-bold">If the kill switch halts outreach</h2>
          <p className="hc-medium">
            Homeowners with open emergencies are told to call vendors directly and see their numbers. Support does not
            dispatch by hand.
          </p>
          <Button variant="secondary" size="small" to={supportPath('SS13', '?macro=kill-switch&from=emergency')}>
            Kill-switch script
          </Button>
        </Card>
      </div>
    </SupportPage>
  );
}
