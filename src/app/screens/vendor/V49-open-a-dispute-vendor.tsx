import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProJobsBreadcrumb, ProNotLivePage } from './_pro-signup';
import './V49-open-a-dispute-vendor.css';

type Issue = 'non-payment' | 'change-order' | 'access' | 'other';

/**
 * Web option cards as drawn; the phone's select shows each as "Issue: …". Figma draws only the first phone value
 * ("Issue: homeowner hasn’t paid"); the others reuse the web wording (review change).
 */
const ISSUES: { value: Issue; web: string; phone: string }[] = [
  { value: 'non-payment', web: 'Non-payment', phone: 'Issue: homeowner hasn’t paid' },
  { value: 'change-order', web: 'Change order refused after work was done', phone: 'Issue: change order refused after work was done' },
  { value: 'access', web: 'Access denied', phone: 'Issue: access denied' },
  { value: 'other', web: 'Other', phone: 'Issue: other' },
];

/** Figma's filled-in dispute (Pro Demo fills it in). The phone frame picks Non-payment, the web frame the change order. */
const DEMO = {
  details: 'Change order approved, then refused after the work',
  outcome: 'Release $48 for the change order',
};

/**
 * V49 Open a dispute (vendor) — Figma J2 mobile 217:11348, web 217:12834 (masters 211:44876 / 211:44877), in
 * "Reputation & standing". Drawn under Jobs (Jobs active), so it's the pro's Jobs journey at /pro/jobs/3 after V52;
 * review change: it opens from V11 Job list's "Problem with a job?" card. Breadcrumb "Jobs / Open a dispute" (Jobs opens V11); the phone's
 * back arrow goes to the previous page; the phone titles it "Report a problem", as drawn.
 * Fields start empty and "Pro Demo" fills in each frame's example. Open dispute is off until an issue and "What
 * happened" are set. Review change: opening makes everything read-only and shows a success banner "Dispute opened"
 * with "The homeowner responds by the deadline." (from the phone note; Figma draws no opened state). Phone Add evidence
 * stands in for a file picker, as on V39 / V50.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of a dispute form for the water heater job
export default function OpenADisputeVendorScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Open a dispute" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you can open a dispute on a job a homeowner booked with you." />
  ) : (
    <OpenADisputeVendor {...props} />
  );
}

function OpenADisputeVendor(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const mobile = device === 'mobile';

  const [issue, setIssue] = useState<Issue | null>(null);
  const [details, setDetails] = useState('');
  const [outcome, setOutcome] = useState('');
  const [added, setAdded] = useState(false);
  const [opened, setOpened] = useState(false);
  const canOpen = !!issue && details.trim() !== '' && !opened;
  const open = () => setOpened(true);

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setIssue(mobile ? 'non-payment' : 'change-order');
        setDetails(DEMO.details);
        setOutcome(DEMO.outcome);
      },
    },
  ]);

  const openedBanner = opened && (
    <Banner tone="success" title="Dispute opened">
      The homeowner responds by the deadline.
    </Banner>
  );

  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Report a problem"
        onBack={() => navigate(-1)}
        bottom={<BottomActions primaryLabel="Open dispute" onPrimary={open} primaryDisabled={!canOpen} />}
      >
        <h1 className="hc-visually-hidden">Open a dispute</h1>
        {openedBanner}
        <Select
          label="Issue"
          required
          placeholder="Choose an issue"
          options={ISSUES.map((i) => ({ value: i.value, label: i.phone }))}
          value={issue ?? ''}
          onValueChange={(v) => setIssue(v as Issue)}
          disabled={opened}
        />
        <Input label="What happened" required value={details} onValueChange={setDetails} readOnly={opened} />
        {added && <ListRow title="Your file" description="Added just now" />}
        <div className="hc-pro-buttons">
          <Button variant="secondary" disabled={added || opened} onClick={() => setAdded(true)}>
            Add evidence
          </Button>
        </div>
        <Input label="Outcome you want" value={outcome} onValueChange={setOutcome} readOnly={opened} />
        <p className="hc-small hc-muted">
          The homeowner responds by the deadline. An AI rules; either side can appeal ($250, waived under $500).
        </p>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="jobs"
      title="Open a dispute"
      subtitle="Water heater repair · J-20931"
      breadcrumb={<ProJobsBreadcrumb current="Open a dispute" />}
    >
      {openedBanner}
      <div className="hc-web__cols">
        <div className="hc-web__col hc-v49-web__issues">
          <ProCard title={<>Issue<RequiredMark /></>}>
            <div className="hc-v49-options" role="radiogroup" aria-label="Issue">
              {ISSUES.map((i) => (
                <OptionCard
                  key={i.value}
                  title={i.web}
                  selected={issue === i.value}
                  disabled={opened}
                  onClick={() => setIssue(i.value)}
                />
              ))}
            </div>
          </ProCard>
        </div>
        <div className="hc-web__col">
          <ProCard title="Details">
            <Input label="What happened" required value={details} onValueChange={setDetails} readOnly={opened} />
            <ImagePlaceholder label="Evidence" height={110} />
            <Input label="Outcome you want" value={outcome} onValueChange={setOutcome} readOnly={opened} />
            <div className="hc-pro-buttons">
              <Button disabled={!canOpen} onClick={open}>
                Open dispute
              </Button>
            </div>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
