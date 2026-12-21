import type { ReactNode } from 'react';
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
import { MyProsView, ProSearchView, useMyProsMenu, useMyProsPage } from './_pro-network-views';
import { Navigate } from 'react-router-dom';
import type { ProNetworkKey } from '../../../components/TabBar/TabBar';
import './C56-find-a-pro.css';

/** C56 Find a pro (coming soon) — Figma mobile 216:19249, web 216:20663 (J1 Request quotes step 7) */
export default function FindAPro(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';
  // Review change: the side menu's Your Pro Network opens its pages here (?view=): Find a Pro (search) and My Pros
  // (Favorites, Hired, Reviews and Complaints are its tabs; their old views open those tabs). Without a view, the Figma
  // "coming soon" page (an area HouseCue doesn't serve yet).
  const [params] = useSearchParams();
  const view = params.get('view');
  // Review change: My Pros' tabs are its side menu on the web, with Recommend a Pro; beside it the title is the page shown
  const prosPage = useMyProsPage();
  const prosMenu = useMyProsMenu(prosPage.id);
  const views: Record<string, { title: string; nav: ProNetworkKey; body: ReactNode }> = {
    search: { title: 'Find a Pro', nav: 'findPro', body: <ProSearchView /> },
    pros: { title: 'My Pros', nav: 'pros', body: <MyProsView /> },
  };
  if (view && ['favorites', 'hired', 'reviews', 'complaints'].includes(view)) {
    const next = new URLSearchParams(params);
    next.set('view', 'pros');
    next.set('tab', view);
    return <Navigate replace to={{ search: `?${next}` }} />;
  }
  const other = view ? views[view] : undefined;
  if (other && mobile)
    return (
      <MobileShell header={{ title: other.title }} tab="plan">
        {other.body}
      </MobileShell>
    );
  if (other)
    return (
      <WebShell nav={other.nav} {...(view === 'pros' ? { section: prosMenu, className: 'hc-section-tabs' } : {})}>
        <div className="hc-web">
          <h1 className="hc-h2">
            {view === 'pros' ? (
              <>
                <span className="hc-c56-title--all">{other.title}</span>
                <span className="hc-c56-title--one">{prosPage.label}</span>
              </>
            ) : (
              other.title
            )}
          </h1>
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
