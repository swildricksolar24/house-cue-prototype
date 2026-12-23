import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { HoldExplainer } from '../../../components/HoldExplainer/HoldExplainer';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { QUESTIONS, saveReview, type Answers } from '../../feedback/feedback';
import { QuestionChips, ReviewDialog } from '../../feedback/ReviewForm';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import './C20-job-completion-and-sign-off.css';

const AUTO_APPROVE = 'No answer in 72 hours? The project is approved automatically.';

/**
 * C20 Job completion and sign-off — Figma mobile 217:32080, web 217:32589 (J1 Payment & review step 1).
 * Variants: "Landlord sign-off + damage flag" (mobile 272:32205, web 272:33211) and
 * "Confirm completion (tenant)" (mobile 272:34551, web 272:35731).
 */
export default function JobCompletionAndSignOff({ variant }: ScreenProps) {
  if (variant === 'Landlord sign-off + damage flag') return <LandlordSignOff />;
  if (variant === 'Confirm completion (tenant)') return <TenantConfirm />;
  return <HomeownerSignOff />;
}

function HomeownerSignOff() {
  const { device } = usePrototype();
  const flow = useFlow();
  const reportProblem = () => flow.go('C31');

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Sign off' }}
        bottom={
          <BottomActions
            primaryLabel="Approve and pay $374"
            onPrimary={flow.goNext}
            secondaryLabel="Report a problem"
            onSecondary={reportProblem}
          />
        }
      >
        <h2 className="hc-h3">Check the work</h2>
        <ImagePlaceholder label="Photos from the pro" height={140} />
        <div>
          <DetailRow label="Quoted price" value="$189" />
          <DetailRow label="Approved change" value="+$185 run capacitor" />
          <DetailRow label="Final price" value="$374" />
          <DetailRow label="Warranty" value="1-year workmanship" />
        </div>
        <p className="hc-small hc-muted">{AUTO_APPROVE}</p>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-web">
        {/* Review change: opened from the job tracker's Check the work (C18 ?state=work-done), so the breadcrumb is
            Jobs / AC repair / Check the work and sign off */}
        <ConsoleBreadcrumb
          parent="Projects"
          parentTo={screenPath('C40')}
          trail={[{ label: 'AC repair', to: `${screenPath('C18')}?state=work-done` }]}
          current="Check the work and sign off"
        />
        <h1 className="hc-h2">Check the work and sign off</h1>
        <div className="hc-web__cols">
          <div className="hc-c20-web__main">
            <Card className="hc-c20-card--gap-3" padding="large" gap={0}>
              <h2 className="hc-large-bold">Photos and checklist</h2>
              <div className="hc-c20-photos">
                <ImagePlaceholder label="Before" height={140} />
                <ImagePlaceholder label="Old part" height={140} />
                <ImagePlaceholder label="After" height={140} />
              </div>
              <p className="hc-medium">✓ Replaced the run capacitor</p>
              <p className="hc-medium">✓ Checked refrigerant pressure</p>
              <p className="hc-medium">✓ Tested cooling upstairs: 58°F at the vents</p>
            </Card>
            <Card className="hc-c20-card--gap-1" padding="large" gap={0}>
              <h2 className="hc-large-bold">Invoice</h2>
              <DetailRow label="Quoted price" value="$189" />
              <DetailRow label="Approved change order" value="+$185 run capacitor" />
              <DetailRow label="Final price" value="$374" actionLabel="View invoice" actionDisabled />
            </Card>
          </div>
          <aside className="hc-c20-web__side">
            <HoldExplainer
              title="When you approve"
              steps={[
                '$374 is charged from your hold.',
                '90% goes to the pro now.',
                '10% is held for 30 days in case something goes wrong.',
              ]}
            />
            <Card className="hc-c20-card--gap-3" padding="large" gap={0}>
              <Button fullWidth onClick={flow.goNext}>
                Approve and pay $374
              </Button>
              <Button fullWidth variant="secondary" onClick={reportProblem}>
                Report a problem
              </Button>
              <p className="hc-small hc-muted">{AUTO_APPROVE}</p>
            </Card>
          </aside>
        </div>
      </div>
    </WebShell>
  );
}

type Flag = 'keep' | 'clear';

function FlagButtons({ flag, setFlag, fill }: { flag: Flag; setFlag: (f: Flag) => void; fill?: boolean }) {
  return (
    <div className={['hc-c20-flag-buttons', fill && 'hc-c20-flag-buttons--fill'].filter(Boolean).join(' ')}>
      <Button variant={flag === 'keep' ? 'secondary' : 'tertiary'} aria-pressed={flag === 'keep'} onClick={() => setFlag('keep')}>
        Keep flag
      </Button>
      <Button variant={flag === 'clear' ? 'secondary' : 'tertiary'} aria-pressed={flag === 'clear'} onClick={() => setFlag('clear')}>
        Clear flag
      </Button>
    </div>
  );
}

function LandlordSignOff() {
  const { device } = usePrototype();
  const flow = useFlow();
  const [flag, setFlag] = useState<Flag>('keep');
  // Review change: the new landlord has no tenants or jobs yet, so there's nothing to sign off: an empty state with Go to
  // Jobs (C86). They used to see the demo's kitchen sink repair (Clara Clayton confirmed it, Copperwick Pipe Co., $214,
  // a tenant-caused damage flag).
  const fresh = useNewUser() === 'landlord';
  // Review change (richer reviews): signing off asks how the pro did, then goes on; Not Now skips it
  const [reviewing, setReviewing] = useState(false);
  const review = reviewing && (
    <ReviewDialog
      title="Signed off. How did Copperwick Pipe Co. do?"
      description="Kitchen sink repair · $214"
      facts={{ quote: true }}
      onSave={(d) => {
        saveReview({ id: 'c20-kitchen-sink', pro: 'copperwick', job: 'Kitchen sink repair', left: 'Nov 18, 2026', quote: true, isNew: true, ...d }, 'landlord');
        flow.goNext();
      }}
      onCancel={flow.goNext}
    />
  );
  if (fresh) {
    const empty = (
      <StateBlock
        title="Nothing to sign off yet"
        body="When a pro finishes a project at one of your properties and the tenant confirms it, you check the work and release the payment here."
        actionLabel="Go to Projects"
        onAction={() => flow.go('C86')}
      />
    );
    if (device === 'mobile') {
      return (
        <MobileShell role="landlord" header={{ title: 'Sign off' }}>
          {empty}
        </MobileShell>
      );
    }
    return (
      <WebShell role="landlord" nav="jobs">
        <div className="hc-web">
          <ConsoleBreadcrumb parent="Projects" parentTo={screenPath('C86')} current="Check the work and sign off" />
          <h1 className="hc-h2">Check the work and sign off</h1>
          {empty}
        </div>
      </WebShell>
    );
  }

  if (device === 'mobile') {
    return (
      <MobileShell
        role="landlord"
        header={{ title: 'Sign off' }}
        bottom={
          <BottomActions
            primaryLabel="Sign off and release $214"
            onPrimary={() => setReviewing(true)}
            secondaryLabel="Report a problem"
            onSecondary={() => flow.go('C31')}
          />
        }
      >
        <Banner tone="success" title="Tenant confirmed">
          Clara confirmed the repair Nov 13, 10:42 AM. Auto-approves in 72 h.
        </Banner>
        <MetricRow label="Kitchen sink · Copperwick Pipe Co." value="$214.00" />
        <Banner tone="warning" title="Likely tenant-caused">
          Vendor note: P-trap cracked by impact; photos show a dent. Keep or clear before sign-off.
        </Banner>
        <FlagButtons flag={flag} setFlag={setFlag} fill />
        <Button variant="link" fullWidth>
          Download damage record
        </Button>
        {review}
      </MobileShell>
    );
  }

  return (
    <WebShell role="landlord" nav="jobs">
      <div className="hc-web">
        <h1 className="hc-h2">Check the work and sign off</h1>
        <div className="hc-web__cols hc-c20-web__cols--landlord">
          <div className="hc-c20-web__col540">
            <Banner tone="success" title="Tenant confirmed">
              Clara Clayton confirmed the repair Nov 13, 10:42 AM. Auto-approves in 72 h if you don’t act.
            </Banner>
            <Card className="hc-c20-card--compact" padding="large" gap={0}>
              <h2 className="hc-large-bold">Invoice · Copperwick Pipe Co.</h2>
              <MetricRow label="Kitchen sink repair" value="$190.00" />
              <MetricRow label="Parts (P-trap)" value="$24.00" />
              <MetricRow label="Total held on your Visa" value="$214.00" />
            </Card>
          </div>
          <div className="hc-c20-web__main">
            <Card className="hc-c20-card--compact" padding="large" gap={0}>
              <h2 className="hc-large-bold">Likely tenant-caused</h2>
              <p className="hc-medium">
                Vendor note: P-trap cracked by impact. Photos show a dent in the trap and a dropped pan nearby.
              </p>
              <FlagButtons flag={flag} setFlag={setFlag} />
              <Button variant="link" fullWidth>
                Download damage record (PDF)
              </Button>
              <p className="hc-small hc-muted">Only you and managers see this. HouseCue does not bill or contact the tenant.</p>
            </Card>
            {/* Web frame has no primary button; sign-off continues the journey from here */}
            <Button onClick={() => setReviewing(true)} className="hc-c20-web__cta">
              Sign off and release $214
            </Button>
            {review}
          </div>
        </div>
      </div>
    </WebShell>
  );
}

function TenantConfirm() {
  const { device } = usePrototype();
  const flow = useFlow();
  const [fixed, setFixed] = useState(true);
  // Review change (richer reviews): the tenant was there for the visit, so they're asked what the landlord can't see
  const [answers, setAnswers] = useState<Answers>({});
  // Review change: the form starts blank for everyone (the private note empty, the sample answer as its placeholder);
  // the sample note is the helper menu's Tenant Demo fill-in
  const [note, setNote] = useState('');
  // Review change: the new tenant has no finished repair to confirm (what they report waits on the landlord or a booked
  // visit), so they get an empty state with Go to Jobs; they used to see the sample "Bluequail Air Service marked the
  // bedroom AC repair done". No fill-in then: there's no form.
  const { persona } = useTenantInvite();
  const fresh = persona.tenantId === 'new-tenant';
  useDemoActions(fresh ? [] : [{ label: 'Tenant Demo', onClick: () => (setNote('Tech was on time and cleaned up'), setAnswers({ arrival: 'On time', clean: 'Spotless', updates: 'Always' })) }]);
  if (fresh) {
    const empty = (
      <StateBlock
        title="Nothing to confirm yet"
        body="When a pro finishes a repair you reported, you tell your landlord here whether it’s fixed."
        actionLabel="Go to Projects"
        onAction={() => flow.go('C40')}
      />
    );
    if (device === 'mobile') {
      return (
        <MobileShell role="tenant" header={{ title: 'Confirm the repair', onBack: () => flow.go('C40') }}>
          {empty}
        </MobileShell>
      );
    }
    return (
      <WebShell role="tenant" nav="jobs">
        <div className="hc-web">
          <ConsoleBreadcrumb parent="Projects" parentTo={screenPath('C40')} current="Confirm the repair" />
          <h1 className="hc-h2">Confirm the repair</h1>
          {empty}
        </div>
      </WebShell>
    );
  }

  const body = (
    <>
      <p className="hc-large-bold">Bluequail Air Service marked the bedroom AC repair done.</p>
      <div role="radiogroup" aria-label="Is the repair done?" className="hc-c20-options">
        <OptionCard
          icon="home"
          title="Yes, it’s fixed"
          description="The AC is cooling again"
          selected={fixed}
          role="radio"
          aria-checked={fixed}
          onClick={() => setFixed(true)}
        />
        <OptionCard
          icon="home"
          title="There’s still a problem"
          description="Tell your landlord what’s wrong"
          selected={!fixed}
          role="radio"
          aria-checked={!fixed}
          onClick={() => setFixed(false)}
        />
      </div>
      <div className="hc-c20-visit">
        <p className="hc-medium-semibold">How was the visit? (optional)</p>
        {QUESTIONS.filter((q) => ['arrival', 'clean', 'updates'].includes(q.key)).map((q) => (
          <QuestionChips key={q.key} q={q} value={answers[q.key] ?? ''} onChange={(v) => setAnswers((a) => ({ ...a, [q.key]: v }))} />
        ))}
        <p className="hc-small hc-muted">Your landlord sees your answers. The pro’s profile only shows them as totals.</p>
      </div>
      <Input
        type="multiline"
        label="Private note to your landlord"
        placeholder="e.g. Tech was on time and cleaned up"
        value={note}
        onValueChange={setNote}
        helper="Only your landlord sees this"
      />
    </>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        role="tenant"
        header={{ title: 'Confirm the repair' }}
        bottom={<BottomActions primaryLabel="Confirm completion" onPrimary={flow.goNext} />}
      >
        {body}
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav="jobs">
      <div className="hc-web">
        <h1 className="hc-h2">Confirm the repair</h1>
        <div className="hc-c20-web__body">
          {body}
          {/* Web frame shows no button; added so the step can be confirmed on web too */}
          <Button onClick={flow.goNext} className="hc-c20-web__cta">
            Confirm completion
          </Button>
        </div>
      </div>
    </WebShell>
  );
}
