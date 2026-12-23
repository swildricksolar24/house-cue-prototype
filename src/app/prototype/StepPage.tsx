import { Suspense } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { getScreen } from '../screens/registry';
import { DemoProvider } from './DemoTools';
import { DeviceFrame } from './DeviceFrame';
import { FlowProvider, useFlow } from './flow';
import { journeyFromUrl, journeyRole, setActiveUser, stepPath, type UserKey } from './journeys';
import { NotBuilt } from './NotBuilt';
import { PrototypeBar } from './PrototypeBar';
import { NewScreenNote } from './newScreens';
import { PageLoading } from './pageLoading';
import { HelpHost } from '../shells/HelpMenu';
import { RequestQuotesHost } from '../screens/homeowner/_request-quotes';

/**
 * /:user/:journey/:step — renders one journey step inside the device frame (or, at /, the landing page: App passes its
 * journey and step). The user (homeowner, landlord, tenant,
 * pro) is in the URL; the screen set comes from the journey (pro sign-up → screens/vendor, so /pro/onboarding/2 is still
 * the shared C02 sign in).
 */
export function StepPage({ user, journey: fixedSlug, step: fixedStep }: { user: UserKey; journey?: string; step?: number }) {
  const params = useParams();
  const slug = fixedSlug ?? params.journey;
  const step = fixedStep ?? params.step;
  const { pathname, search } = useLocation();
  const { journey, redirect } = journeyFromUrl(user, slug);
  const index = Number(step) - 1;
  if (!journey || !(index >= 0 && index < journey.steps.length)) return <Navigate to="/" replace />;
  // Old or mismatched links (e.g. /homeowner/landlord-portfolio/2, and /homeowner/onboarding/1 → /) go to the canonical address
  const canonical = stepPath(journey.slug, index + 1, user);
  if (redirect || (canonical === '/' && pathname !== '/')) return <Navigate to={{ pathname: canonical, search }} replace />;
  // Links built while this step renders keep this user in the URL
  setActiveUser(user);

  return (
    <FlowProvider role={journeyRole(journey)} journey={journey} index={index}>
      <DemoProvider>
        <DeviceFrame>
          <Step />
          {/* Review change: the Help menu's pop-ups and page tours (shells/HelpMenu.tsx), inside the phone on a phone */}
          <HelpHost />
          {/* Review change: Request Quotes, a pop-up over any page (prototype/requestQuotes.ts) */}
          <RequestQuotesHost />
        </DeviceFrame>
      </DemoProvider>
      <PrototypeBar />
      <NewScreenNote />
    </FlowProvider>
  );
}

function Step() {
  const { role, step } = useFlow();
  const { pathname } = useLocation();
  const Screen = getScreen(role, step.code);
  if (!Screen) return <NotBuilt />;
  return (
    <Suspense fallback={null}>
      <Screen key={`${step.code}-${step.label}`} variant={step.label} />
      {/* Review change: a short skeleton load each time a page opens (pageLoading.tsx) */}
      <PageLoading key={pathname} code={step.code} />
    </Suspense>
  );
}
