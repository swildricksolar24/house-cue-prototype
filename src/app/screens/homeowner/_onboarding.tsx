import type { ReactNode } from 'react';
import { loadJson, saveJson } from '../../prototype/store';
import './_onboarding.css';

/**
 * Helpers shared by the J1 onboarding screens (C02–C07, C41, X05, X08). Not a screen: the registry only picks up
 * files named <CODE>-<slug>.tsx. The web "Step n of 6" header + progress bar inside the centred card has no HC
 * component yet (reported as a library gap).
 */

/**
 * Review change: the home the homeowner confirmed on sign-up step 2 (C04), kept while they move between steps so that
 * going back from step 3 (Your agent) opens their house details again instead of an empty address.
 * Review change: kept for this sign-up only. Any sign-in, sign-out or new user clears it (newUser.ts clearNewUser), so
 * a New homeowner no longer finds the address and details an earlier user confirmed in this tab (it was kept in memory
 * until a reload, e.g. Current homeowner's 2218 W Palm Ln showed on the New homeowner's Your home).
 */
export type SavedHome = { address: string; details: Record<string, string>; who: string };
const SAVED_HOME_KEY = 'hc-signup-home';
export const getSavedHome = () => loadJson<SavedHome | null>('session', SAVED_HOME_KEY, null);
export const saveHome = (home: SavedHome) => saveJson('session', SAVED_HOME_KEY, home);

/** "Step n of N" + 4px progress bar used at the top of web onboarding cards */
export function WebStepHeader({ step, total = 6 }: { step: number; total?: number }) {
  return (
    <>
      <p className="hc-small hc-muted">
        Step {step} of {total}
      </p>
      <div
        className="hc-onb-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={step}
        aria-label={`Step ${step} of ${total}`}
      >
        <div className="hc-onb-progress__fill" style={{ width: `${(step / total) * 100}%` }} />
      </div>
    </>
  );
}

/** The homeowner sign-up's three steps (shorter onboarding, Option A) */
// Review change: Profile (C94) after Account, so the homeowner sign-up is 4 steps
const ONBOARDING_STEPS = ['Account', 'Profile', 'Your home', 'Your agent'] as const;

/**
 * Review change: the landlord sign-up's four steps (C02, C03, C41, C04 rental owner), shown with the same labelled
 * stepper as the homeowner's (was "Step n of 4" + the progress bar on web, the app bar's step on the phone). The last
 * step is Properties (was Your home): the landlord adds their rental properties there.
 */
export const LANDLORD_STEPS = ['Account', 'Language', 'Agreements', 'Properties'] as const;

/**
 * Review change: the tenant's three steps from the landlord's invite (C02 sign-in, C41 tenant agreements, C85 access
 * times), with the same labelled stepper (was "Step n of 3" + the progress bar on web, the app bar's step on the phone;
 * the sign-in had no step shown)
 */
export const TENANT_STEPS = ['Account', 'Agreements', 'Access times'] as const;

/**
 * Review change: a labelled stepper for the homeowner onboarding (replaces "Step n of 3" + the progress bar on
 * Sign up, Your home and Your agent). Done steps show a check, the current one is filled, later ones are outlined;
 * the line between two steps fills once the first is done. Not in the HC library yet (no Stepper component).
 * Also used by the pro sign-up (`steps` = its 8 steps; `compact` on a phone: smaller dots, labels for screen readers only).
 */
export function OnboardingStepper({
  step,
  steps = ONBOARDING_STEPS,
  compact = false,
}: {
  step: number;
  steps?: readonly string[];
  compact?: boolean;
}) {
  return (
    <ol
      className={`hc-onb-stepper${compact ? ' hc-onb-stepper--compact' : ''}`}
      aria-label={`Sign-up progress: step ${step} of ${steps.length}`}
    >
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < step ? 'done' : n === step ? 'current' : 'todo';
        return (
          <li key={label} className={`hc-onb-stepper__item hc-onb-stepper__item--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="hc-onb-stepper__dot" aria-hidden>
              {state === 'done' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                n
              )}
            </span>
            <span className="hc-onb-stepper__label">
              {label}
              {state === 'done' && <span className="hc-visually-hidden"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Centred white card on the web onboarding page (Figma "body" > "card": 40 padding, 16 gap, radius 16) */
export function WebCard({ width = 560, children, className }: { width?: number; children: ReactNode; className?: string }) {
  return (
    <section className={['hc-onb-card', className].filter(Boolean).join(' ')} style={{ width }}>
      {children}
    </section>
  );
}

/**
 * Modal dialog over a 25% scrim (Figma "Scrim" + "Dialog": 24 padding, 12 gap, radius 20). No HC/Dialog component
 * exists yet (reported as a library gap). Uses position: fixed, which pins to the phone frame on mobile.
 */
export function Dialog({
  title,
  children,
  actions,
  onClose,
  width = 342,
  showClose = true,
  className,
}: {
  title: string;
  children?: ReactNode;
  actions: ReactNode;
  onClose?: () => void;
  width?: number;
  /** Extra class on the panel (review change: e.g. a tall dialog that scrolls) */
  className?: string;
  /** Show a × close button in the top-right corner (needs onClose) */
  showClose?: boolean;
}) {
  return (
    <div className="hc-onb-dialog" onKeyDown={(e) => e.key === 'Escape' && onClose?.()}>
      <div className="hc-onb-dialog__scrim" onClick={onClose} aria-hidden />
      <div
        className={['hc-onb-dialog__panel', className].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ width }}
      >
        {showClose && onClose && (
          <button type="button" className="hc-onb-dialog__close" aria-label="Close" onClick={onClose} autoFocus>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
        <h2 className={`hc-h4${showClose && onClose ? ' hc-onb-dialog__title--with-close' : ''}`}>{title}</h2>
        {children}
        <div className="hc-onb-dialog__actions">{actions}</div>
      </div>
    </div>
  );
}

/** Text button in link colour (underlined in Figma) */
export function TextLink({
  children,
  onClick,
  align = 'center',
  underline = true,
}: {
  children: ReactNode;
  onClick?: () => void;
  align?: 'left' | 'center';
  underline?: boolean;
}) {
  return (
    <button
      type="button"
      className={`hc-onb-text-link hc-focus-ring hc-onb-text-link--${align}${underline ? ' hc-onb-text-link--underline' : ''}`}
      onClick={onClick}
      disabled={!onClick}
    >
      {children}
    </button>
  );
}
