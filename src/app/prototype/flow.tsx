import { createContext, useContext, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { getActiveUser, screenPath, stepPath, type Journey, type JourneyStep, type RoleKey } from './journeys';

import { openRequestQuotes } from './requestQuotes';

export type Flow = {
  role: RoleKey;
  journey: Journey;
  /** 0-based index of the current step */
  index: number;
  step: JourneyStep;
  nextPath?: string;
  backPath?: string;
  /** Go to the next step of this journey (no-op at the end) */
  goNext: () => void;
  /** Go to the previous step (or browser back at the start) */
  goBack: () => void;
  /** Jump to the first step showing a screen code, e.g. go('C14'); `search` opens a branch, e.g. go('C02', '?state=signin') */
  go: (code: string, search?: string) => void;
};

const FlowCtx = createContext<Flow | null>(null);

/**
 * Where a finished journey lands: landlord → Portfolio (C79), tenant → Tenant home (C84), pro → Go-live checklist (V07,
 * a new pro is in review; the signed-in pro's home is V08 Today), otherwise Home (C08)
 */
function endPath(journey: Journey) {
  if (journey.slug === 'landlord-portfolio') return screenPath('C79');
  if (journey.slug === 'tenant') return screenPath('C84');
  if (journey.slug === 'pro-sign-up') return screenPath('V07');
  // Support console: My queue (SS02)
  if (journey.slug.startsWith('support-')) return screenPath('SS02', 'support');
  // Admin console: Operations overview (AD01)
  if (journey.slug.startsWith('admin-')) return screenPath('AD01', 'admin');
  return screenPath('C08');
}

export function FlowProvider({ role, journey, index, children }: { role: RoleKey; journey: Journey; index: number; children: ReactNode }) {
  const navigate = useNavigate();
  // Paths keep the current user (/landlord/…, /tenant/…); see stepPath / screenPath
  const nextPath = index + 1 < journey.steps.length ? stepPath(journey.slug, index + 2) : undefined;
  const backPath = index > 0 ? stepPath(journey.slug, index) : undefined;
  const flow: Flow = {
    role,
    journey,
    index,
    step: journey.steps[index],
    nextPath,
    backPath,
    // At the end of a journey the primary CTA returns to the role's home screen
    goNext: () => navigate({ pathname: nextPath ?? endPath(journey), search: '' }),
    goBack: () => (backPath ? navigate(backPath) : navigate(-1)),
    // Review change (simpler Request Quotes): C13 is a pop-up over this page (a tenant's Report an Issue is still a page)
    go: (code, search) => (code === 'C13' && getActiveUser() !== 'tenant' ? openRequestQuotes(search) : navigate({ pathname: screenPath(code), search: search ?? '' })),
  };
  return <FlowCtx.Provider value={flow}>{children}</FlowCtx.Provider>;
}

/** Current journey step and navigation helpers for a screen. Screens wire their primary CTA to goNext(). */
export function useFlow() {
  const f = useContext(FlowCtx);
  if (!f) throw new Error('useFlow must be used inside a journey step route');
  return f;
}

/** Same as useFlow but returns null outside a journey (e.g. in Storybook) */
export function useOptionalFlow() {
  return useContext(FlowCtx);
}
