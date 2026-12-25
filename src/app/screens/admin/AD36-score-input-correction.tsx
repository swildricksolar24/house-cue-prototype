import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  DISPUTES,
  PARTS,
  disputeById,
  effectNow,
  reopenCorrection,
  saveCorrection,
  scoreAfter,
  tierName,
  tierOf,
  useScoringState,
} from './_scoring-data';
import './AD36-score-input-correction.css';

type Decision = 'correct' | 'reject';

/**
 * AD36 Score input correction — Figma web 215:5673 (J4 Admin), drawn as "panel on AD25". A pro disputes an input to
 * their score (V36: "Disagree with an input?"); the admin corrects it or rejects the dispute, and the score is
 * recomputed. Nav: Vendors, as Figma highlights. Opens Copperwick Pipe Co.'s dispute, as drawn; ?vendor= opens another
 * (Valley Drain Pros, Mesquite Electric: the Disputed inputs card on Scoring and tier configuration links each with
 * ?from=scoring).
 * Review change (redesign for the ~726px content column): Figma's two columns (Disputed input | a 440px Decision card)
 * are stacked, Disputed input first.
 * Review change: Figma calls it a panel on AD25; it's its own page reached from AD25's new Disputed inputs card, and
 * the subtitle's page name links back there (Figma: "Panel on Scoring and tier configuration", plain text).
 * Review change: the form starts blank (no decision, no reason; Figma draws Correct the input and a reason filled
 * in). Admin Demo on the helper menu fills Figma's choice and reason. Score after and Tier after show once a decision
 * is chosen (Reject: "78 (no change)"), computed from the input's effect at today's weight for its part and the saved
 * tier lines on Scoring and tier configuration (Figma: 78 → 84, Approved (no change)).
 * Review change: Save decision needs a decision and a reason. Saving replaces the form with the outcome (score and
 * tier tiles, the decision and reason), shows a success banner with a link to the System audit log (AD16,
 * ?from=corrections) and logs the before and after there; AD25's Disputed inputs shows Corrected or Rejected. Change
 * decision opens the form again (the logged entry stays).
 * Review change: Figma's breadcrumb parent is Scoring and tier configuration; it follows ?from= like every admin page
 * (Admin when opened directly).
 */
export default function ScoreInputCorrection(_: ScreenProps) {
  const [params] = useSearchParams();
  const d = disputeById(params.get('vendor')) ?? DISPUTES[0];
  const state = useScoringState();
  const config = state.config;
  const done = state.corrections[d.id];
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState<string | null>(null);

  // Another dispute (?vendor=) starts its own blank form
  useEffect(() => {
    setDecision(null);
    setReason('');
    setNote(null);
  }, [d.id]);

  useDemoActions(
    done
      ? []
      : [
          {
            label: 'Admin Demo',
            onClick: () => {
              setDecision('correct');
              setReason(d.demoReason);
            },
          },
        ],
  );

  const tierBefore = tierName(tierOf(d.score, config.lines), config.lines);
  const after = decision ? scoreAfter(d, config, decision) : d.score;
  const tierAfter = tierName(tierOf(after, config.lines), config.lines);
  const effect = effectNow(d, config);
  const ready = !!decision && !!reason.trim();

  const save = () => {
    if (!decision) return;
    saveCorrection(d, { decision, reason: reason.trim(), before: d.score, after, tierBefore, tierAfter });
    const scoreLine = after === d.score ? `${d.score} (no change)` : `${d.score} → ${after}`;
    const tierLine = tierAfter === tierBefore ? `${tierAfter} (no change)` : `${tierBefore} → ${tierAfter}`;
    setNote(
      decision === 'correct'
        ? `${d.vendor}: input corrected. Score recomputed: ${scoreLine}, ${tierLine}. The override holds until the next source refresh. Logged to the system audit log.`
        : `${d.vendor}: dispute rejected. The input stays: score ${scoreLine}. The pro is told why. Logged to the system audit log.`,
    );
    setDecision(null);
    setReason('');
  };

  return (
    <AdminPage
      active="vendors"
      breadcrumb={useAdminCrumb('Score input correction')}
      title={`Score input correction · ${d.vendor}`}
      subtitle={
        <>
          Panel on <Link to={adminPath('AD25', '?from=corrections')}>Scoring and tier configuration</Link>
        </>
      }
      className="hc-ad36"
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=corrections')}>View in the System audit log</Link>
        </Banner>
      )}

      <Card gap={2}>
        <h2 className="hc-large-bold">Disputed input</h2>
        <dl className="hc-support-kv">
          <div>
            <dt>Input</dt>
            <dd>{d.input}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{d.source}</dd>
          </div>
          <div>
            <dt>Part</dt>
            <dd>
              {PARTS[d.part].name} ({config.weights[d.part]})
            </dd>
          </div>
          <div>
            <dt>Effect</dt>
            <dd>{done?.decision === 'correct' ? `−${effect} points · removed` : `−${effect} points`}</dd>
          </div>
        </dl>
        <p className="hc-medium">{d.evidence}</p>
        <ImagePlaceholder label={`Evidence (${d.files} ${d.files === 1 ? 'file' : 'files'})`} height={100} />
      </Card>

      {done ? (
        <Card gap={3}>
          <div className="hc-ad36-head">
            <h2 className="hc-large-bold">Decision</h2>
            <StatusPill label={done.decision === 'correct' ? 'Input corrected' : 'Dispute rejected'} tone={done.decision === 'correct' ? 'success' : 'neutral'} />
          </div>
          <div className="hc-support__grid2">
            <StatTile label="Score" value={String(done.after)} meta={done.after === done.before ? 'no change' : `was ${done.before}`} />
            <StatTile label="Tier" value={done.tierAfter} meta={done.tierAfter === done.tierBefore ? 'no change' : `was ${done.tierBefore}`} />
          </div>
          <dl className="hc-support-kv">
            <div>
              <dt>Decision</dt>
              <dd>{done.decision === 'correct' ? 'Correct the input' : 'Reject'}</dd>
            </div>
            <div>
              <dt>Reason</dt>
              <dd>{done.reason}</dd>
            </div>
            <div>
              <dt>Decided</dt>
              <dd>Nov 18 · Dana Ortiz (you)</dd>
            </div>
          </dl>
          <div className="hc-support-actions">
            <Button variant="secondary" to={adminPath('AD25', '?from=corrections')}>
              Back to scoring
            </Button>
            <Button variant="secondary" onClick={() => reopenCorrection(d.id)}>
              Change decision
            </Button>
          </div>
        </Card>
      ) : (
        <Card gap={2}>
          <h2 className="hc-large-bold" id="hc-ad36-decision">
            Decision
            <RequiredMark />
          </h2>
          <div role="radiogroup" aria-labelledby="hc-ad36-decision" className="hc-ad36-options">
            <OptionCard
              title="Correct the input"
              description="Override with a note until the next source refresh"
              selected={decision === 'correct'}
              onClick={() => setDecision('correct')}
            />
            <OptionCard title="Reject" selected={decision === 'reject'} onClick={() => setDecision('reject')} />
          </div>
          <Input label="Reason" required placeholder="Why, for the pro and the audit log" value={reason} onValueChange={setReason} />
          {decision && (
            <dl className="hc-support-kv">
              <div>
                <dt>Score after</dt>
                <dd>{after === d.score ? `${d.score} (no change)` : `${d.score} → ${after}`}</dd>
              </div>
              <div>
                <dt>Tier after</dt>
                <dd>{tierAfter === tierBefore ? `${tierAfter} (no change)` : `${tierBefore} → ${tierAfter}`}</dd>
              </div>
            </dl>
          )}
          <div className="hc-ad36-save">
            <Button disabled={!ready} onClick={save}>
              Save decision
            </Button>
            {!ready && <p className="hc-small hc-muted">{decision ? 'Add a reason to save.' : 'Choose a decision and add a reason.'}</p>}
          </div>
        </Card>
      )}
    </AdminPage>
  );
}
