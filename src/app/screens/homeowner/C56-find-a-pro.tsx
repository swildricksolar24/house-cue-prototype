import { Banner } from '../../../components/Banner/Banner';
import { Explainer } from '../../shells/Explainer';
import { ListRow } from '../../../components/ListRow/ListRow';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { useSearchParams } from 'react-router-dom';
import { FavoritesView, HiredView } from './_find-pro-views';
import './C56-find-a-pro.css';

/** C56 Find a pro (coming soon) — Figma mobile 216:19249, web 216:20663 (J1 Request quotes step 7) */
export default function FindAPro(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';
  // Review change: Find a Pro's side menu (shells/sectionMenus.tsx) opens Favorites and Pros You've Hired here (?view=)
  const [params] = useSearchParams();
  const view = params.get('view');
  const other = view === 'favorites' ? { title: 'Favorites', body: <FavoritesView /> } : view === 'hired' ? { title: 'Pros You’ve Hired', body: <HiredView /> } : null;
  if (other && mobile)
    return (
      <MobileShell header={{ title: other.title }} tab="plan">
        {other.body}
      </MobileShell>
    );
  if (other)
    return (
      <WebShell nav="findPro">
        <div className="hc-web">
          <h1 className="hc-h2">{other.title}</h1>
          {other.body}
        </div>
      </WebShell>
    );

  const options = (
    <div className="hc-c56-options">
      <button type="button" className="hc-c56-option" onClick={flow.goNext}>
        <ListRow
          title="Share a project brief"
          description={mobile ? 'Send a ready-made brief to any contractor' : 'Ready-made brief for any contractor'}
        />
      </button>
      <button type="button" className="hc-c56-option" onClick={() => flow.go('C58')}>
        <ListRow title="Log an outside project" description="Keep your home record complete" />
      </button>
    </div>
  );

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Find a pro' }} tab="plan">
        <Banner title="Quotes and booking are coming">You’re on the waitlist for Flagstaff. We’ll tell you when they open.</Banner>
        {options}
        <p className="hc-small hc-muted">In an emergency, you’ll see safety steps, shutoffs and local emergency numbers.</p>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="findPro">
      <div className="hc-web">
        <header className="hc-c56-web__head">
          <h1 className="hc-h2">Find a pro</h1>
          <Explainer k="find-pro" />
          <p className="hc-medium hc-muted">Coming soon to Flagstaff</p>
        </header>
        <div className="hc-c56-web__cols">
          <Card>
            <h2 className="hc-large-bold">You’re on the waitlist</h2>
            <MetricRow label="Area" value="Flagstaff, AZ" />
            <MetricRow label="Homes waiting" value="1,240" />
          </Card>
          <Card>
            <h2 className="hc-large-bold">Meanwhile</h2>
            {options}
          </Card>
        </div>
      </div>
    </WebShell>
  );
}
