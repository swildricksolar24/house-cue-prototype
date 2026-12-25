import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProJobsBreadcrumb, ProNotLivePage } from './_pro-signup';
import './V52-report-homeowner.css';

const CATEGORIES = ['Harassment or threats', 'Unsafe conditions', 'Discrimination', 'Asked to pay outside the app'];

/** Figma's filled-in report (Pro Demo fills it in) */
const DEMO = { category: 'Unsafe conditions', details: 'Loose wiring near the panel; homeowner insisted I continue' };

/**
 * V52 Report homeowner — Figma J2 mobile 217:11456, web 217:13001 (masters 211:44882 / 211:44883), in "Reputation &
 * standing". Drawn under Jobs (Jobs active in the side nav and tab bar), so it is the pro's Jobs journey at
 * /pro/jobs/2. Review change: it opens from V11 Job list's "Problem with a job?" card (job detail, V12, isn't built);
 * the breadcrumb's Jobs opens V11, and the phone's back arrow goes to the previous page.
 * Category and details start empty and "Pro Demo" fills in the Figma report (Unsafe conditions). Send report is off
 * until both are set. Review change: sending makes everything read-only and shows a success banner "Report sent" with
 * the web subtitle's "Trust and safety reviews every report." (Figma draws no sent state).
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of a report form about the water heater job’s homeowner
export default function ReportHomeownerScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Report a homeowner" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you can report a homeowner from a job they booked with you." />
  ) : (
    <ReportHomeowner {...props} />
  );
}

function ReportHomeowner(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();

  const [category, setCategory] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(false);
  const [sent, setSent] = useState(false);
  const canSend = !!category && details.trim() !== '' && !sent;
  const send = () => setSent(true);

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setCategory(DEMO.category);
        setDetails(DEMO.details);
      },
    },
  ]);

  const sentBanner = sent && (
    <Banner tone="success" title="Report sent">
      Trust and safety reviews every report.
    </Banner>
  );

  const options = (
    <div className="hc-v52-options" role="radiogroup" aria-label="Category">
      {CATEGORIES.map((c) => (
        <OptionCard key={c} title={c} selected={category === c} disabled={sent} onClick={() => setCategory(c)} />
      ))}
    </div>
  );

  const blockSwitch = (
    <Switch label="Block this homeowner" checked={block} onCheckedChange={setBlock} disabled={sent} />
  );

  if (device === 'mobile') {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Report homeowner"
        onBack={() => navigate(-1)}
        bottom={<BottomActions primaryLabel="Send report" onPrimary={send} primaryDisabled={!canSend} />}
      >
        <h1 className="hc-visually-hidden">Report a homeowner</h1>
        {sentBanner}
        <span className="hc-input__label">
          Category
          <RequiredMark />
        </span>
        {options}
        <Input type="multiline" label="What happened" required value={details} onValueChange={setDetails} readOnly={sent} />
        {blockSwitch}
        <p className="hc-small hc-muted">
          Messages are attached automatically. If you’re unsafe, you may leave; no score penalty.
        </p>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="jobs"
      title="Report a homeowner"
      subtitle="Trust and safety reviews every report"
      breadcrumb={<ProJobsBreadcrumb current="Report a homeowner" />}
    >
      {sentBanner}
      <div className="hc-web__cols">
        <div className="hc-web__col hc-v52-web__categories">
          <ProCard title={<>Category<RequiredMark /></>}>{options}</ProCard>
        </div>
        <div className="hc-web__col">
          <ProCard title="Details">
            <Input label="What happened" required value={details} onValueChange={setDetails} readOnly={sent} />
            <ImagePlaceholder label="Evidence" height={100} />
            {blockSwitch}
            <div className="hc-pro-buttons">
              <Button disabled={!canSend} onClick={send}>
                Send report
              </Button>
            </div>
            <p className="hc-small hc-muted">
              If you leave for safety, the job pauses and support follows up. No score penalty.
            </p>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
