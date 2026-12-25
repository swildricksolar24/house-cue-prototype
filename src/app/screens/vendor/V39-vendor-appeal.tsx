import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V39-vendor-appeal.css';

/** Figma's filled statement (Pro Demo fills it in) */
const STATEMENT = 'We had a valid policy; the carrier sent the wrong certificate';
const DECIDES = 'A senior reviewer recommends; an admin decides. You’ll see the decision here.';

/**
 * V39 Vendor appeal — Figma J2 mobile 217:11635, web 217:13290 (masters 211:44868 / 211:44869), in "Reputation &
 * standing". A page of the pro app under Account, opened from Appeal on V38 Account status: breadcrumb
 * "Account / Account status / Appeal"; the phone's back arrow goes to V38. The J2 branches "Appeal removal" (232:18724)
 * and "Claim profile fails" (232:17212) show this same screen, so it has no extra states.
 * The statement starts empty and "Pro Demo" fills in the Figma text; Send appeal is off until there is one.
 * Review change: sending turns the form off and shows a success banner "Appeal sent" (Figma draws no sent state); on
 * web "What happens next" moves on (Sent done, Senior review current). Phone Add evidence stands in for a file
 * picker, as on V50: it adds a "Your file" row and turns off.
 */
export default function VendorAppeal(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const account = `${screenPath('V24', 'pro')}${keep}`;
  const status = `${screenPath('V38', 'pro')}${keep}`;

  const [statement, setStatement] = useState('');
  const [added, setAdded] = useState(false);
  const [sent, setSent] = useState(false);
  const canSend = statement.trim() !== '' && !sent;
  const send = () => setSent(true);

  useDemoActions([{ label: 'Pro Demo', onClick: () => setStatement(STATEMENT) }]);

  const sentBanner = sent && (
    <Banner tone="success" title="Appeal sent">
      {DECIDES}
    </Banner>
  );

  if (device === 'mobile') {
    return (
      <ProAppMobilePage
        appTitle="Appeal"
        onBack={() => navigate(status)}
        bottom={<BottomActions primaryLabel="Send appeal" onPrimary={send} primaryDisabled={!canSend} />}
      >
        <h1 className="hc-visually-hidden">Appeal</h1>
        <p className="hc-medium">Tell us why the decision should change.</p>
        <Input type="multiline" label="Your statement" required value={statement} onValueChange={setStatement} readOnly={sent} />
        {added && <ListRow title="Your file" description="Added just now" />}
        <div className="hc-pro-buttons">
          <Button variant="secondary" disabled={added || sent} onClick={() => setAdded(true)}>
            Add evidence
          </Button>
        </div>
        {sentBanner || (
          <Banner tone="info" title="Free to appeal">
            {DECIDES}
          </Banner>
        )}
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      title="Appeal"
      subtitle="Removal, suspension and rejection appeals are free"
      breadcrumb={
        <ConsoleBreadcrumb
          parent="Account"
          parentTo={account}
          trail={[{ label: 'Account status', to: status }]}
          current="Appeal"
        />
      }
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          {sentBanner}
          <ProCard title="Your statement">
            <Input label="What should we know?" required value={statement} onValueChange={setStatement} readOnly={sent} />
            <ImagePlaceholder label="Evidence (certificate, emails)" height={140} />
            <div className="hc-pro-buttons">
              <Button disabled={!canSend} onClick={send}>
                Send appeal
              </Button>
            </div>
          </ProCard>
        </div>
        <div className="hc-web__col hc-v39-web__side">
          <ProCard title="What happens next">
            <div className="hc-v39-timeline">
              <TimelineStep state={sent ? 'done' : 'current'} title="Sent" meta="Today" />
              <TimelineStep state={sent ? 'current' : 'upcoming'} title="Senior review" meta="Usually 2 business days" />
              <TimelineStep state="upcoming" title="Admin decision" meta="Final" />
            </div>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
