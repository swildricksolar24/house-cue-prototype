import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { useSupportState } from '../support/_support-data';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  BETA_GOALS,
  flagHousehold,
  setRaterPaused,
  setVerificationMode,
  useBeta,
  type RaterNow,
  type VerificationMode,
} from './_beta-data';
import { usePayouts } from './_money-data';
import './AD43-beta-and-rater-oversight.css';

type Pending = { kind: 'mode'; mode: VerificationMode } | { kind: 'pause'; rater: RaterNow } | null;

const MODE_NOTE: Record<VerificationMode, string> = {
  shadow:
    'Shadow: the agent’s pass/fail is recorded and compared with people’s decisions but never gates release. Live unlocks at beta exit.',
  manual: 'Manual: a person checks every proof-photo case and the agent’s pass/fail isn’t run. Live unlocks at beta exit.',
};

/**
 * AD43 Beta and rater oversight — Figma web 486:75532 (J4 Admin, "Agent skills and beta oversight (Nov 17)", AW38; flow
 * "Beta oversight → agent policy → payout release (AW38, AW7)", whose next steps are AD11 and AD08). The Phoenix beta:
 * the three exit goals and enrolment, verification mode (Shadow / Manual / Live), the raters and their agreement with
 * the agent, credit rates and caps, the beta vendor roster and the enrolled households. Nav: Platform, as Figma
 * highlights it (AD01's "Phoenix beta goals →" tile opens this page). Data and session state: _beta-data.ts (useBeta).
 * The goal numbers are AD01's tile: 2 of 3 met · photos 92% · rater agreement 87% · disputes inconclusive.
 * Review change (fit to the content column): Figma's two columns (Verification mode and Raters; a 420px column with
 * Credit rates and caps, Beta vendors and Enrolled households) stack in reading order: the main column first, then
 * Credit rates and Beta vendors side by side, then Enrolled households full width.
 * Review change: Raters is a table (Figma: plain rows in a card). The cases sit under the rater's name with the metro and
 * trade (Figma: "Ironwood Air (Tucson · HVAC)" and "41 cases" in their own columns); Agreement and Status keep columns,
 * and each pro rater has Pause / Resume (Figma: no action drawn). Pause asks to confirm; the status pill and the
 * "2 of 3 pro raters active" line beside the heading change. Staff adjudicators can't be paused here.
 * Review change: choosing Manual asks to confirm, then the mode buttons, the note under them and the badge in the header
 * change ("Manual · a person checks every case"); Shadow switches back the same way. Live stays off until beta exit, as
 * drawn.
 * Review change: Flag a household opens an address field under the list (blank; Admin Demo fills it); Flag household
 * adds the home to the list ("Enrolled today · 0 jobs in beta") and the Enrolled households tile counts it (186 → 187).
 * Review change: a word value on a goal tile ("Inconclusive") is one step smaller (20px, Figma: 24px like the numbers), so
 * it fits its quarter-width tile without breaking mid-word.
 * Review change: a "Paused releases and policy" card at the end (Figma: none) carries the flow's next steps: the
 * releases paused for photo review (counted from Payout release and overrides, AD08, as SS25's decisions leave them)
 * with a button to AD08, and Agent policy and guardrails (AD11), both with ?from=beta.
 */
export default function BetaAndRaterOversight(_: ScreenProps) {
  const beta = useBeta();
  const { marks } = useSupportState();
  const paused = usePayouts(marks).filter((p) => p.paused).length;
  const crumb = useAdminCrumb('Beta and rater oversight');
  const [pending, setPending] = useState<Pending>(null);
  const [flagging, setFlagging] = useState(false);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState<string | null>(null);

  useDemoActions(flagging ? [{ label: 'Admin Demo', onClick: () => setAddress('4410 N 36th St, Phoenix') }] : []);

  const listed = beta.households.some((h) => h.address.toLowerCase() === address.trim().toLowerCase());
  const met = BETA_GOALS.filter((g) => g.met).length;
  const activeRaters = beta.raters.filter((r) => !r.staff && !r.paused).length;
  const proRaters = beta.raters.filter((r) => !r.staff).length;

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === 'mode') {
      setVerificationMode(pending.mode);
      setNote(
        pending.mode === 'manual'
          ? 'Verification is Manual: a person checks every proof-photo case. Logged to the system audit log.'
          : 'Verification is back in Shadow: the agent’s pass/fail is recorded but never gates release. Logged to the system audit log.',
      );
    } else {
      setRaterPaused(pending.rater.id, true);
      setNote(`${pending.rater.name} is paused as a rater. Their open cases go to the other raters.`);
    }
    setPending(null);
  };

  const resume = (r: RaterNow) => {
    setRaterPaused(r.id, false);
    setNote(`${r.name} can rate cases again. Credit still vests only at ≥ 85% agreement with check cases.`);
  };

  const flag = () => {
    flagHousehold(address.trim());
    setNote(`${address.trim()} is flagged: its jobs count in the beta metrics.`);
    setAddress('');
    setFlagging(false);
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={crumb}
      title="Phoenix beta and rater oversight"
      subtitle="Feb 8 – May 8, 2027 · today is beta day 36 (launch, Mar 15). Tucson booking opens only when all three goals pass."
      actions={
        <span className="hc-ad43-badge">
          <Icon name="visibility" size={16} />
          {beta.mode === 'shadow' ? 'Shadow Mode · A Person Checks This' : 'Manual · A Person Checks Every Case'}
        </span>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      <div className="hc-support__tiles" aria-label={`${met} of ${BETA_GOALS.length} goals met`}>
        {BETA_GOALS.map((g) => (
          <StatTile
            key={g.label}
            label={g.label}
            value={g.value}
            meta={g.meta}
            className={Number.isNaN(parseFloat(g.value)) ? 'hc-ad43-tile--word' : undefined}
          />
        ))}
        <StatTile label="Enrolled households" value={beta.enrolled} meta="of ~200 · flagged below" />
      </div>

      <Card gap={2}>
        <h2 className="hc-large-bold">Verification mode</h2>
        <div className="hc-ad43-modes" role="group" aria-label="Verification mode">
          {(['shadow', 'manual'] as const).map((m) => (
            <Button
              key={m}
              variant={beta.mode === m ? 'primary' : 'secondary'}
              aria-pressed={beta.mode === m}
              onClick={() => setPending(beta.mode === m ? null : { kind: 'mode', mode: m })}
            >
              {m === 'shadow' ? 'Shadow' : 'Manual'}
            </Button>
          ))}
          <Button variant="secondary" disabled title="Unlocks at beta exit">
            Live
          </Button>
        </div>
        {pending?.kind === 'mode' && (
          <div className="hc-ad43-confirm" role="group" aria-label="Confirm verification mode">
            <p className="hc-medium-semibold">
              {pending.mode === 'manual' ? 'Switch verification to Manual?' : 'Switch verification back to Shadow?'}
            </p>
            <p className="hc-small hc-muted">{MODE_NOTE[pending.mode]}</p>
            <div className="hc-support-actions">
              <Button size="small" onClick={confirm}>
                {pending.mode === 'manual' ? 'Switch to Manual' : 'Switch to Shadow'}
              </Button>
              <Button size="small" variant="secondary" onClick={() => setPending(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
        <p className="hc-small hc-muted">{MODE_NOTE[beta.mode]}</p>
      </Card>

      <section className="hc-ad43-section" aria-labelledby="hc-ad43-raters">
        <div className="hc-ad43-head">
          <h2 id="hc-ad43-raters" className="hc-large-bold">
            Raters
          </h2>
          <span className="hc-small hc-muted">
            {activeRaters} of {plural(proRaters, 'pro rater')} active
          </span>
        </div>
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-admin-table">
            <thead>
              <tr>
                <th scope="col">Rater</th>
                <th scope="col">Agreement</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="hc-visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {beta.raters.map((r) => {
                const asking = pending?.kind === 'pause' && pending.rater.id === r.id;
                return (
                  <tr key={r.id} className={asking ? 'is-current' : undefined}>
                    <th scope="row">
                      <span className="hc-admin-cell">
                        <span>{r.name}</span>
                        <span className="hc-small hc-muted">
                          {r.where} · {r.cases} cases
                        </span>
                        {asking && (
                          <span className="hc-ad43-confirm hc-ad43-confirm--row" role="group" aria-label={`Pause ${r.name}`}>
                            <span className="hc-medium-semibold">Pause {r.name}?</span>
                            <span className="hc-small hc-muted">
                              They get no new cases until resumed; their open cases go to the other raters.
                            </span>
                            <span className="hc-support-actions">
                              <Button size="small" onClick={confirm}>
                                Pause rater
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => setPending(null)}>
                                Cancel
                              </Button>
                            </span>
                          </span>
                        )}
                      </span>
                    </th>
                    <td className="hc-ad43-agree">{r.agreement}</td>
                    <td>
                      <StatusPill label={r.paused ? 'Paused' : 'Active'} tone={r.paused ? 'warning' : 'success'} />
                    </td>
                    <td className="hc-ad43-action">
                      {r.staff ? (
                        <span className="hc-small hc-muted">Staff</span>
                      ) : r.paused ? (
                        <Button size="small" variant="secondary" onClick={() => resume(r)}>
                          Resume
                        </Button>
                      ) : (
                        <Button size="small" variant="secondary" disabled={asking} onClick={() => setPending({ kind: 'pause', rater: r })}>
                          Pause
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="hc-support__grid2">
        <Card gap={1}>
          <h2 className="hc-large-bold">Credit rates and caps</h2>
          <p className="hc-small">Spec review: $40 flat · Rating: $1.50 a case</p>
          <p className="hc-small">Daily cap 25 cases · balance cap $250</p>
          <p className="hc-small">Vests at ≥ 85% agreement with check cases</p>
          <p className="hc-small">Expires 12 months after it’s earned</p>
        </Card>
        <Card gap={1}>
          <h2 className="hc-large-bold">Beta vendors · 50</h2>
          <p className="hc-small">Route A · Approved/Preferred: 41</p>
          <p className="hc-small">Route B · Provisional, thin trades after license + insurance: 9 (HVAC 4, handyman 3, pest 2)</p>
        </Card>
      </div>

      <Card gap={1}>
        <h2 className="hc-large-bold">Enrolled households</h2>
        <p className="hc-small hc-muted">Recruited by landing page and email. Flag a home to include its jobs in beta metrics.</p>
        <div className="hc-ad43-homes">
          {beta.households.map((h) => (
            <ListRow key={h.address} title={h.address} description={h.line} />
          ))}
        </div>
        {flagging ? (
          <div className="hc-ad43-flag">
            <Input
              label="Home address" required
              placeholder="Street, city"
              value={address}
              onValueChange={setAddress}
              error={listed ? 'This home is already enrolled' : undefined}
            />
            <div className="hc-support-actions">
              <Button size="small" disabled={!address.trim() || listed} onClick={flag}>
                Flag household
              </Button>
              <Button
                size="small"
                variant="secondary"
                onClick={() => {
                  setFlagging(false);
                  setAddress('');
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" className="hc-ad43-flag-btn" onClick={() => setFlagging(true)}>
            Flag a household
          </Button>
        )}
      </Card>

      <Card gap={3}>
        <h2 className="hc-large-bold">Paused releases and policy</h2>
        <p className="hc-medium">
          {paused
            ? `${plural(paused, 'release')} paused for photo review. Their 72-hour clocks wait for a rater or adjudicator.`
            : 'No releases paused for photo review. Every clock is running.'}
        </p>
        <div className="hc-support-actions">
          <Button variant="secondary" to={adminPath('AD08', '?from=beta')}>
            Payout release and overrides
          </Button>
          <Button variant="secondary" to={adminPath('AD11', '?from=beta')}>
            Agent policy and guardrails
          </Button>
        </div>
      </Card>
    </AdminPage>
  );
}
