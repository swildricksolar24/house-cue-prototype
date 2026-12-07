import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { DemoProvider } from './prototype/DemoTools';
import { DeviceFrame } from './prototype/DeviceFrame';
import { HomeProvider } from './prototype/HomeContext';
import { ChooseAccount } from './screens/homeowner/_choose-account';
import { JourneyMap } from './prototype/JourneyMap';
import { PrototypeBar } from './prototype/PrototypeBar';
import { PrototypeProvider } from './prototype/PrototypeContext';
import { StepPage } from './prototype/StepPage';
import { LANDING, userKeys } from './prototype/journeys';

/**
 * Review change: a new page opens at the top. The window kept its scroll between pages, so a link low on one page (e.g.
 * Set on the tenant Home's access row) opened the next page part-way down. Browser back/forward (POP) keeps its scroll.
 */
function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

export function App() {
  return (
    <PrototypeProvider>
      <HomeProvider>
      <ScrollToTop />
      <Routes>
        {/* Review change: the site starts on the landing page (C39, homeowner onboarding step 1), served at / itself
            (its old address /homeowner/onboarding/1 redirects here). The six-users page ("Who uses HouseCue") moved to
            /journeys, reached from the prototype bar's ☰ button. */}
        <Route path="/" element={<StepPage user={LANDING.user} journey={LANDING.journey} step={LANDING.step} />} />
        <Route
          path="/journeys"
          element={
            <>
              <JourneyMap />
              <PrototypeBar />
            </>
          }
        />
        {/* Review change: Choose an account, after accepting an invite and signing in (and Switch account) */}
        <Route
          path="/accounts"
          element={
            <>
              <DemoProvider>
                <DeviceFrame>
                  <ChooseAccount />
                </DeviceFrame>
              </DemoProvider>
              <PrototypeBar />
            </>
          }
        />
        {userKeys.map((user) => (
          <Route key={user} path={`/${user}/:journey/:step`} element={<StepPage user={user} />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </HomeProvider>
    </PrototypeProvider>
  );
}
