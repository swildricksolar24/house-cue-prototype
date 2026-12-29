import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ListRow } from '../../../components/ListRow/ListRow';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C68-rebate-claim.css';

/**
 * Review change: the rebate is for a new AC, and the one at home is still the old one (its page, the budget), so nothing
 * is "found" yet: every proof item reads as still needed, with where to get it.
 */
const PROOF = [
  { title: 'Invoice', description: 'Still needed · upload the installer’s invoice' },
  { title: 'AHRI certificate', description: 'Still needed · your installer can send it' },
  { title: 'Model and serial', description: 'Still needed · on the label on your AC unit' },
  { title: 'Installer license', description: 'Still needed · the installer’s ROC number' },
];

/** C68 Rebate claim — Figma mobile 218:19987, web 218:21431 (J1 Membership & credits step 7) */
export default function RebateClaim(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: the claim starts with its proof still to gather (was Ready to submit); the button still moves on to
  // the next step
  const submitLabel = 'Gather proof with agent';

  const proof = (items: typeof PROOF) => items.map((p) => <ListRow key={p.title} title={p.title} description={p.description} />);

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Rebate claim' }} tab="plan" background="page">
        <div className="hc-c68-stack">
          <Card>
            <h2 className="hc-large-bold">SRP AC rebate · $400</h2>
            <MetricRow label="Sponsor" value="SRP" />
            <MetricRow label="Deadline" value="Mar 31, 2027" />
            <MetricRow label="Status" value="Needs proof" />
          </Card>
          <h3 className="hc-medium-semibold">Proof checklist</h3>
          <div>{proof(PROOF.slice(0, 3))}</div>
          <Button fullWidth onClick={flow.goNext}>
            {submitLabel}
          </Button>
          <p className="hc-small hc-muted">If SRP doesn’t accept agent submissions, you submit the pack the agent prepared.</p>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="budget">
      <div className="hc-web">
        <header className="hc-c68-web__head">
          <h1 className="hc-h2">Rebate claim</h1>
          <p className="hc-medium hc-muted">SRP AC rebate · $400 · deadline Mar 31, 2027</p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-web__col">
            <Card>
              <h2 className="hc-large-bold">Proof checklist</h2>
              {proof(PROOF)}
            </Card>
            <div className="hc-c68-actions">
              <Button onClick={flow.goNext}>{submitLabel}</Button>
              <Button variant="secondary">Download claim pack</Button>
            </div>
          </div>
          <div className="hc-c68-web__side">
            <Card>
              <h2 className="hc-large-bold">Status</h2>
              <ol className="hc-c68-timeline">
                <TimelineStep state="current" title="Gather proof" meta="0 of 4 items" />
                <TimelineStep state="upcoming" title="Ready to submit" />
                <TimelineStep state="upcoming" title="Approved" />
                <TimelineStep state="upcoming" title="Paid" meta="Added to Money saved" />
              </ol>
            </Card>
            <Banner>Denied claims show the reason, with an option to resubmit.</Banner>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
