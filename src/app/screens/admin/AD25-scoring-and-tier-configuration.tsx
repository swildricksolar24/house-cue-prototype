import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  DISPUTES,
  PARTS,
  describeChange,
  effectNow,
  sameConfig,
  saveScoring,
  tierMoves,
  tierName,
  useScoringState,
  type ScoringConfig,
} from './_scoring-data';
import './AD25-scoring-and-tier-configuration.css';

/** The form keeps what's typed (strings); a number is read from it when it's whole and 0–100 */
type Draft = { weights: string[]; lines: string[] };
const toDraft = (c: ScoringConfig): Draft => ({ weights: c.weights.map(String), lines: c.lines.map(String) });
const num = (v: string) => (/^\d{1,3}$/.test(v.trim()) && Number(v) <= 100 ? Number(v) : NaN);
const LINE_NAMES = ['Preferred', 'Approved', 'Probationary'];

/** Admin Demo's edit: reply time counts for more, years in business for less (moves 14 in Phoenix, 6 in Tucson) */
const DEMO: ScoringConfig = { weights: [30, 25, 20, 11, 14], lines: [85, 70, 60] };
const DEMO_REASON = 'Beta survey: homeowners rank reply time and on-time arrival above years in business.';

/**
 * AD25 Scoring and tier configuration — Figma web 215:5422 (J4 Admin). The vendor score's five weights (same parts
 * and weights as the pro's My score and tier, V36) and the three tier lines; changes apply after preview and save.
 * Nav: Vendors, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma's two columns (Weights and Tier lines | What each tier
 * unlocks and the Phoenix / Tucson changes tiles in a 420px column) are stacked: Weights, Tier lines, the two tiles
 * side by side, then What each tier unlocks.
 * Review change: the Weight cells and the tier-line fields are editable and start at the saved values (Figma draws
 * filled fields). The Weights card shows the running total; Save needs a total of 100 and Preferred > Approved >
 * Probationary.
 * Review change: the tiles count real pros. Before a change they read 0; after a change they say "Preview to see"
 * until Preview is pressed, then show how many of Phoenix's 412 and Tucson's 184 pros change tier (the AD12 vendor
 * counts), with the moves listed under them (e.g. Approved → Preferred). Admin Demo's edit (Stability 15 → 11,
 * Operations 10 → 14) gives Figma's 14 and 6. Figma's Tucson tile has no line under the number; both tiles say
 * "vendors change tier".
 * Review change: Figma has no reason field. A change needs a reason (new "Save changes" card, blank; Admin Demo on
 * the helper menu fills the edit and the reason) and a preview of that exact change before Save works. Save applies
 * it, shows a success banner with a link to the System audit log (AD16, ?from=scoring), logs it with the before and
 * after, and lists it in Recent changes (new card). Discard puts the saved values back.
 * Review change: "What each tier unlocks" follows the saved tier lines ("Below 60" becomes "Below 62" if the
 * Probationary line moves).
 * Review change: new card "Disputed inputs": the pros who disputed an input to their score, each opening Score input
 * correction (AD36, ?vendor=…&from=scoring), which Figma calls a panel on this page. The status follows the decision
 * made there.
 * Review change: Figma's breadcrumb parent is "Routing rules and SLA targets" (AD32, the page before it in the
 * journey); the breadcrumb follows ?from= like every admin page (Admin when opened directly).
 */
export default function ScoringAndTierConfiguration(_: ScreenProps) {
  const state = useScoringState();
  const saved = state.config;
  const [draft, setDraft] = useState<Draft>(() => toDraft(saved));
  const [reason, setReason] = useState('');
  const [previewed, setPreviewed] = useState<ScoringConfig | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const weights = draft.weights.map(num);
  const lines = draft.lines.map(num);
  const total = weights.reduce((a, w) => a + (Number.isNaN(w) ? 0 : w), 0);
  const weightsOk = weights.every((w) => !Number.isNaN(w)) && total === 100;
  const linesOk = lines.every((l) => !Number.isNaN(l)) && lines[0] > lines[1] && lines[1] > lines[2];
  const valid = weightsOk && linesOk;
  const config: ScoringConfig = { weights, lines };
  const changed = valid ? !sameConfig(config, saved) : draft.weights.some((w, i) => w !== String(saved.weights[i])) || draft.lines.some((l, i) => l !== String(saved.lines[i]));
  const isPreviewed = valid && changed && !!previewed && sameConfig(previewed, config);
  const ready = isPreviewed && !!reason.trim();

  const phoenix = isPreviewed ? tierMoves('phoenix', saved, config) : null;
  const tucson = isPreviewed ? tierMoves('tucson', saved, config) : null;

  useDemoActions([
    {
      label: 'Admin Demo',
      onClick: () => {
        setDraft(toDraft(DEMO));
        setReason(DEMO_REASON);
        setPreviewed(null);
        setNote(null);
      },
    },
  ]);

  const edit = (key: keyof Draft, i: number, v: string) => {
    setDraft({ ...draft, [key]: draft[key].map((x, j) => (j === i ? v : x)) });
    setNote(null);
  };
  const discard = () => {
    setDraft(toDraft(saved));
    setReason('');
    setPreviewed(null);
  };
  const save = () => {
    const p = tierMoves('phoenix', saved, config).total;
    const t = tierMoves('tucson', saved, config).total;
    saveScoring(saved, config, reason.trim());
    setNote(`Saved. ${p} pros in Phoenix and ${t} in Tucson change tier; they see the new score and tier on My score and tier tomorrow morning. Logged to the system audit log with your reason.`);
    setReason('');
    setPreviewed(null);
  };

  const missing = !valid
    ? 'Fix the weights or tier lines first.'
    : !isPreviewed
      ? 'Preview the change to see who changes tier.'
      : !reason.trim()
        ? 'Add a reason to save.'
        : null;

  const tileValue = (m: { total: number } | null) => (!changed ? '0' : m ? String(m.total) : '—');
  const tileMeta = !changed || isPreviewed ? 'vendors change tier' : 'Preview to see';
  const savedTier = (i: 0 | 1 | 3) => tierName(i, saved.lines);

  return (
    <AdminPage
      active="vendors"
      breadcrumb={useAdminCrumb('Scoring and tier configuration')}
      title="Scoring and tier configuration"
      subtitle="Matches the Vendor Network scoring config · changes apply after preview and save"
      actions={
        <>
          <Button variant="secondary" disabled={!valid || !changed || isPreviewed} onClick={() => setPreviewed(config)}>
            Preview
          </Button>
          <Button disabled={!ready} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=scoring')}>View in the System audit log</Link>
        </Banner>
      )}

      <Card gap={2}>
        <h2 className="hc-large-bold">Weights (total 100)</h2>
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-admin-table hc-ad25-table">
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col" className="hc-ad25-weight">
                  Weight
                </th>
                <th scope="col">Inputs</th>
              </tr>
            </thead>
            <tbody>
              {PARTS.map((p, i) => (
                <tr key={p.name}>
                  <th scope="row">{p.name}</th>
                  <td className="hc-ad25-weight">
                    <Input
                      label={`${p.name} weight`}
                      hideLabel
                      type="number"
                      value={draft.weights[i]}
                      error={Number.isNaN(weights[i]) ? ' ' : undefined}
                      onValueChange={(v) => edit('weights', i, v)}
                    />
                  </td>
                  <td>{p.inputs}</td>
                </tr>
              ))}
              <tr className="hc-ad25-total">
                <th scope="row">Total</th>
                <td className="hc-ad25-weight">{total}</td>
                <td>{total === 100 ? <StatusPill label="Adds up to 100" tone="success" /> : <StatusPill label={`${total > 100 ? total - 100 + ' over' : 100 - total + ' short'}: must total 100`} tone="danger" />}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card gap={2}>
        <h2 className="hc-large-bold">Tier lines</h2>
        <div className="hc-support__grid3">
          {LINE_NAMES.map((name, i) => (
            <Input
              key={name}
              label={name}
              type="number"
              value={draft.lines[i]}
              onValueChange={(v) => edit('lines', i, v)}
              error={Number.isNaN(lines[i]) ? 'A whole number, 0–100' : i < 2 && !Number.isNaN(lines[i + 1]) && lines[i] <= lines[i + 1] ? `Must be above ${LINE_NAMES[i + 1]}` : undefined}
            />
          ))}
        </div>
      </Card>

      <div className="hc-support__grid2">
        <StatTile label="Phoenix changes" value={tileValue(phoenix)} meta={tileMeta} />
        <StatTile label="Tucson changes" value={tileValue(tucson)} meta={tileMeta} />
      </div>

      {phoenix && tucson && (
        <Card gap={2}>
          <h2 className="hc-large-bold">Preview: who changes tier</h2>
          <p className="hc-small hc-muted">{describeMoves(saved, config)}</p>
          {phoenix.total + tucson.total === 0 ? (
            <p className="hc-medium">No pro changes tier. Scores move, tiers stay the same.</p>
          ) : (
            <div className="hc-support-table-wrap">
              <table className="hc-support-table hc-admin-table">
                <thead>
                  <tr>
                    <th scope="col">Move</th>
                    <th scope="col">Phoenix</th>
                    <th scope="col">Tucson</th>
                  </tr>
                </thead>
                <tbody>
                  {mergeMoves(phoenix.moves, tucson.moves).map((m) => (
                    <tr key={m.key}>
                      <th scope="row">
                        {tierName(m.from, saved.lines)} → {tierName(m.to, config.lines)}
                      </th>
                      <td>{m.phoenix}</td>
                      <td>{m.tucson}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {changed && (
        <Card gap={3}>
          <h2 className="hc-large-bold">Save changes</h2>
          <Input label="Reason (required)" type="multiline" placeholder="Why the weights or tier lines change" value={reason} onValueChange={setReason} />
          <p className="hc-small hc-muted">Logged to the system audit log with the before and after.</p>
          <div className="hc-ad25-save">
            {missing && <p className="hc-small hc-muted">{missing}</p>}
            <div className="hc-support-actions">
              <Button variant="secondary" onClick={discard}>
                Discard
              </Button>
              <Button disabled={!ready} onClick={save}>
                Save
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card gap={0}>
        <h2 className="hc-large-bold">What each tier unlocks</h2>
        <ListRow title={savedTier(0)} description="Badge, no holdback, ranked higher" />
        <ListRow title={`${savedTier(1)} and above`} description="Service plans" />
        <ListRow title={savedTier(3)} description="Out-of-network leads only; never Unqualified" />
      </Card>

      <Card gap={2}>
        <h2 className="hc-large-bold">Disputed inputs · {DISPUTES.filter((d) => !state.corrections[d.id]).length}</h2>
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-admin-table hc-ad25-disputes">
            <thead>
              <tr>
                <th scope="col">Vendor</th>
                <th scope="col">Input</th>
                <th scope="col">Effect</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="hc-visually-hidden">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {DISPUTES.map((d) => {
                const c = state.corrections[d.id];
                return (
                  <tr key={d.id}>
                    <th scope="row">
                      <span className="hc-admin-cell">
                        <span>{d.vendor}</span>
                        <span className="hc-small hc-muted">
                          {d.metro} · filed {d.filed}
                        </span>
                      </span>
                    </th>
                    <td>
                      <span className="hc-admin-cell">
                        <span>{d.input}</span>
                        <span className="hc-small hc-muted">{PARTS[d.part].name}</span>
                      </span>
                    </td>
                    <td className="hc-admin-nowrap">−{effectNow(d, saved)} points</td>
                    <td className="hc-admin-nowrap">
                      {c ? (
                        <StatusPill label={c.decision === 'correct' ? 'Corrected' : 'Rejected'} tone={c.decision === 'correct' ? 'success' : 'neutral'} />
                      ) : (
                        <StatusPill label="Open" tone="info" />
                      )}
                    </td>
                    <td className="hc-admin-nowrap">
                      <Button size="small" variant="secondary" to={adminPath('AD36', `?vendor=${d.id}&from=scoring`)}>
                        {c ? 'View' : 'Review'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {state.configChanges.length > 0 && (
        <Card gap={2}>
          <h2 className="hc-large-bold">Recent changes</h2>
          <ul className="hc-ad25-changes">
            {[...state.configChanges].reverse().map((c, i) => (
              <li key={i} className="hc-ad25-change">
                <p className="hc-medium-semibold">{c.change}</p>
                <p className="hc-small hc-muted">
                  {c.when} · Admin · Phoenix {c.phoenix}, Tucson {c.tucson} change tier · Reason: {c.reason}
                </p>
              </li>
            ))}
          </ul>
          <p className="hc-small hc-muted">
            Every change is logged to the <Link to={adminPath('AD16', '?from=scoring')}>system audit log</Link>.
          </p>
        </Card>
      )}
    </AdminPage>
  );
}

function describeMoves(from: ScoringConfig, to: ScoringConfig) {
  return `Change: ${describeChange(from, to)}. Counted on today’s live pros: 412 in Phoenix, 184 in Tucson.`;
}

function mergeMoves(
  a: { from: 0 | 1 | 2 | 3; to: 0 | 1 | 2 | 3; count: number }[],
  b: { from: 0 | 1 | 2 | 3; to: 0 | 1 | 2 | 3; count: number }[],
) {
  const rows = new Map<string, { key: string; from: 0 | 1 | 2 | 3; to: 0 | 1 | 2 | 3; phoenix: number; tucson: number }>();
  for (const [list, metro] of [
    [a, 'phoenix'],
    [b, 'tucson'],
  ] as const) {
    for (const m of list) {
      const key = `${m.from}-${m.to}`;
      const r = rows.get(key) ?? { key, from: m.from, to: m.to, phoenix: 0, tucson: 0 };
      r[metro] += m.count;
      rows.set(key, r);
    }
  }
  return [...rows.values()].sort((x, y) => y.phoenix + y.tucson - (x.phoenix + x.tucson));
}
