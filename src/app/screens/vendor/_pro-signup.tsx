import type { CSSProperties, ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Chip } from '../../../components/Chip/Chip';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { VendorTabBar, type VendorNavKey } from '../../../components/VendorTabBar/VendorTabBar';
import { VendorWebSideNav } from '../../../components/VendorWebSideNav/VendorWebSideNav';
import { useFlow } from '../../prototype/flow';
import { screenPath, stepPath } from '../../prototype/journeys';
import { MobileShell } from '../../shells/MobileShell';
import { NOT_BUILT } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import { OnboardingStepper } from '../homeowner/_onboarding';
import { Card } from '../../../components/Card/Card';
import './_pro-signup.css';

/**
 * Shared layout for the pro (vendor) sign-up and go-live screens, J2 "Join & plan / Verification / Profile, area, rates
 * & availability" (V27, V01–V07). Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 *
 * Web (Figma 1440×900): HC/Web Top Bar (onboarding; marketing on V27), then a centred 1024px column (same column as the
 * landing page): breadcrumb, header row (h1 + subtitle, optional buttons on the right), then the screen's cards.
 * Mobile: HC/App Bar (title, "n of 10"), the stepper, content, HC/Bottom Actions. Web: the breadcrumb, then the stepper (review change: was stepper first).
 *
 * Breadcrumb (web): the path the pro took, carried in ?from=:
 * - from=for-pros: came from the landing page's For Pros page (Join as a pro) → "For pros" links back there
 * - otherwise "For pros" is the pro landing page V27
 * - from=signin: signed in as the pro (Pro Demo) → V07 is their home page, a one-level crumb; steps opened from it
 *   (Upload renewal → V02) show "Go-live checklist / <page>"
 */

/** Total steps in the counters ("1 of 10" … "10 of 10"). Review change: was 8 (Figma); V46 has a step of its own and V01 is split in two */
const PRO_STEPS = 10;

/**
 * Review change (review decision): a new pro goes V01 Sign up → V01b Business details → V02 → V03 → V04 → V05 → V06 → V07, then V53 Choose your plan
 * and V46 Vetting payment (opened from the checklist's Plan row). Was the Figma J2 journey order, with the plan second and
 * the vetting fee after V03 (sharing its step); Figma's own "n of 8" counters differ again. Not built:
 * V22 Portfolio and V40 Calendar connect (no step of their own here).
 */
const PRO_STEP_LABELS = ['Sign up', 'Business', 'License', 'Background check', 'Trades and area', 'Hours', 'Payouts', 'Go live', 'Plan', 'Vetting fee'] as const;

/** Each screen's step */
const PRO_STEP_OF: Record<string, number> = { V01: 1, V01b: 2, V02: 3, V03: 4, V04: 5, V05: 6, V06: 7, V07: 8, V53: 9, V46: 10 };

/** The plan picked on V53 (kept in this browser tab for the go-live checklist); Free until the pro picks */
export type ProPlan = 'free' | 'pro';
const PLAN_KEY = 'hc-pro-plan';
/** Whether the pro has picked a plan on V53 yet (the go-live checklist's Plan row is "To do" until then) */
export function hasProPlan(): boolean {
  try {
    return sessionStorage.getItem(PLAN_KEY) !== null;
  } catch {
    return false;
  }
}
export function getProPlan(): ProPlan {
  try {
    return sessionStorage.getItem(PLAN_KEY) === 'pro' ? 'pro' : 'free';
  } catch {
    return 'free';
  }
}
export function setProPlan(plan: ProPlan) {
  try {
    sessionStorage.setItem(PLAN_KEY, plan);
  } catch {
    /* private mode: the choice just isn't remembered */
  }
}

/**
 * Review change: a stepper at the top of every pro sign-up step (web and phone) so the pro sees where they are: done
 * steps show a check, the current one is filled. Same stepper as the homeowner sign-up. Not on V27 (not a step).
 */
function ProStepper({ compact }: { compact?: boolean }) {
  const step = PRO_STEP_OF[useFlow().step.code];
  if (!step) return null;
  return <OnboardingStepper step={step} steps={PRO_STEP_LABELS} compact={compact} />;
}

/** The ?from= value, kept on every link through the sign-up */
export function useProFrom() {
  return new URLSearchParams(useLocation().search).get('from');
}

/** Next / any step of the pro sign-up, keeping ?from= so the breadcrumb stays the real path */
export function useProNav() {
  const flow = useFlow();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  return {
    next: () => navigate(`${flow.nextPath ?? screenPath('V07', 'pro')}${keep}`),
    back: () => (flow.backPath ? navigate(`${flow.backPath}${keep}`) : navigate(-1)),
    /** Step n of the pro journey (1 = V27 landing, 2 = V01 …) */
    step: (n: number) => navigate(`${stepPath('pro-sign-up', n, 'pro')}${keep}`),
    /** A pro screen by its code, wherever it sits in the order (e.g. V02 for Upload renewal) */
    screen: (code: string) => navigate(`${screenPath(code, 'pro')}${keep}`),
    keep,
  };
}

/**
 * "For pros / Join as a pro / <page>" (shorter on V27 and V01). Signed in as the pro (?from=signin), V07 is their home:
 * "Go-live checklist" alone there, "Go-live checklist / <page>" on a step opened from it.
 */
function ProBreadcrumb({ current }: { current: string }) {
  const from = useProFrom();
  const { keep } = useProNav();
  const code = useFlow().step.code;
  if (from === 'signin') {
    // Review change: the signed-in pro opens the checklist from Account (V24); it was their home page, a one-level crumb
    if (code === 'V07') return <ConsoleBreadcrumb parent="Account" parentTo={`${screenPath('V24', 'pro')}${keep}`} current={current} />;
    return <ConsoleBreadcrumb parent="Go-live checklist" parentTo={`${screenPath('V07', 'pro')}${keep}`} current={current} />;
  }
  if (code === 'V27') return <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C39', 'homeowner')} current="For pros" />;
  const forPros = forProsPath(from);
  if (code === 'V01') return <ConsoleBreadcrumb parent="For pros" parentTo={forPros} current={current} />;
  return (
    <ConsoleBreadcrumb
      parent="For pros"
      parentTo={forPros}
      trail={[{ label: 'Join as a pro', to: `${stepPath('pro-sign-up', 2, 'pro')}${keep}` }]}
      current={current}
    />
  );
}

/** The "For pros" page: the landing page's For Pros view if the pro came from there, else the pro landing page V27 */
function forProsPath(from: string | null) {
  return from === 'for-pros' ? `${screenPath('C39', 'homeowner')}?view=for-pros` : stepPath('pro-sign-up', 1, 'pro');
}

/** Web page: top bar, breadcrumb, header row and the screen's content */
export function ProWebPage({
  title,
  subtitle,
  actions,
  children,
  topBar = 'onboarding',
  className,
}: {
  title: string;
  subtitle: ReactNode;
  /** Buttons on the right of the header row */
  actions?: ReactNode;
  children: ReactNode;
  topBar?: 'onboarding' | 'marketing';
  className?: string;
}) {
  // Review change: on a step (with the stepper) the breadcrumb sits above the stepper; on V27 (no stepper) it stays over
  // the title
  const stepped = !!PRO_STEP_OF[useFlow().step.code];
  // Review change (review decision): on a step the title and subtitle are centred over the one column of cards
  return (
    <WebShell layout={topBar} className={['hc-pro-web', stepped && 'hc-pro-web--centred', className].filter(Boolean).join(' ')}>
      {stepped && (
        <div className="hc-pro-web__top">
          <ProBreadcrumb current={title} />
          <ProStepper />
        </div>
      )}
      <div className="hc-pro-web__head">
        <div className="hc-pro-web__title">
          {!stepped && <ProBreadcrumb current={title} />}
          <h1 className="hc-h2">{title}</h1>
          <p className="hc-medium hc-muted">{subtitle}</p>
        </div>
        {actions && <div className="hc-pro-web__actions">{actions}</div>}
      </div>
      {children}
    </WebShell>
  );
}

/**
 * Review change (review decision): on every sign-up step the cards stack in one centred column, with the buttons
 * (`actions`, usually <ProBack /> and the main button) under them on the right. Was two columns, the main button in a
 * card or the header row.
 */
export function ProStack({ actions, wide, children }: { actions?: ReactNode; /** 640px instead of 520px, for a wide table (V04) */ wide?: boolean; children: ReactNode }) {
  return (
    <div className={['hc-pro-web__stack', wide && 'hc-pro-web__stack--wide'].filter(Boolean).join(' ')}>
      <ProCol>
        {children}
        {actions && <div className="hc-pro-web__form-actions">{actions}</div>}
      </ProCol>
    </div>
  );
}

/** Back on a sign-up step (secondary, review decision): always the previous step of the journey */
export function ProBack() {
  const nav = useProNav();
  return (
    <Button variant="secondary" onClick={nav.back}>
      Back
    </Button>
  );
}

/**
 * Two columns of cards; `left` is the fixed width of the left column in Figma (px of the 1096 content width at 1440).
 * The right column fills the rest (1096 − 24 gap − left), so both keep the Figma proportions in the 1024 column.
 */
export function ProCols({ left, children }: { left?: number; children: ReactNode }) {
  const style = left ? ({ '--hc-pro-left': `${left}fr`, '--hc-pro-right': `${1096 - 24 - left}fr` } as CSSProperties) : undefined;
  return (
    <div className="hc-pro-web__cols" style={style}>
      {children}
    </div>
  );
}

export function ProCol({ children }: { children: ReactNode }) {
  return <div className="hc-pro-col">{children}</div>;
}

/** Bordered card with a Large/Bold title (Figma "card": card fill, 1px border, radius 12, padding 16, gap 8) */
export function ProCard({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <Card className={['hc-pro-card', className].filter(Boolean).join(' ')}>
      {(title || aside) && (
        <div className="hc-pro-card__head">
          {title && <h2 className="hc-large-bold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </Card>
  );
}

/** Mobile page: app bar with "n of 10" and progress, content, bottom actions */
export function ProMobilePage({
  appTitle,
  step,
  bottom,
  children,
  className,
}: {
  appTitle: string;
  /** Step counter (1–9); omitted on pages without one */
  step?: number;
  bottom?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const nav = useProNav();
  return (
    <MobileShell
      className={['hc-pro-mobile', className].filter(Boolean).join(' ')}
      header={{
        title: appTitle,
        onBack: nav.back,
        // Review change: the stepper below replaces the app bar's progress bar; "n of 10" stays
        ...(step ? { step: `${step} of ${PRO_STEPS}` } : {}),
      }}
      bottom={bottom}
    >
      <ProStepper compact />
      {children}
    </MobileShell>
  );
}

/** Selectable pill (Figma chips: trades, languages, sub-steps): HC Chip, plus the pro screens' hover border */
export function ProChip({ label, selected, onClick }: { label: string; selected?: boolean; onClick?: () => void }) {
  return (
    <Chip className="hc-pro-chip" selected={!!selected} aria-pressed={selected} onClick={onClick} disabled={!onClick}>
      {label}
    </Chip>
  );
}

/** Key–value rows (mobile summaries): muted key, semibold value on the right */
export function ProKeyValues({ rows }: { rows: { key: string; value: ReactNode; tone?: 'danger' }[] }) {
  return (
    <dl className="hc-pro-kv">
      {rows.map((r) => (
        <div key={r.key} className="hc-pro-kv__row">
          <dt className="hc-medium hc-muted">{r.key}</dt>
          <dd className={`hc-medium-semibold${r.tone ? ` hc-pro-kv__value--${r.tone}` : ''}`}>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Data table inside a card (Figma "table": tint header, bordered rows). Shared-component gap: data Table. */
export function ProTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="hc-pro-table">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="hc-small">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={j === 0 ? 'hc-medium-semibold' : 'hc-medium'}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The pro app (signed in, after go-live): HC/Vendor Web Side Nav and   */
/* HC/Vendor Tab Bar. Every section has its main page: Today (V08),     */
/* Requests (V09), Jobs (V11), Earnings (V16) and Account (V22).        */
/* ------------------------------------------------------------------ */

/** Sections greyed out until their screens exist (none now; kept for the next role or section) */
const PRO_NAV_DISABLED: VendorNavKey[] = [];

/** Nav targets, keeping ?from= so the breadcrumb stays the real path */
function useProNavPaths(): Partial<Record<VendorNavKey, string>> {
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  return {
    today: `${screenPath('V08', 'pro')}${keep}`,
    // Review change: Requests opens V09 Agent outreach inbox (it was greyed out)
    requests: `${screenPath('V09', 'pro')}${keep}`,
    // Review change: Jobs opens V11 Job list (it was greyed out except on V52 / V49)
    jobs: `${screenPath('V11', 'pro')}${keep}`,
    earnings: `${screenPath('V16', 'pro')}${keep}`,
    // Review change: Account opens V24 Settings (Figma's Account tab page); V22 opens from its Profile row
    account: `${screenPath('V24', 'pro')}${keep}`,
  };
}

/**
 * Breadcrumb on the Jobs pages (V52, V49): "Jobs / <page>" as drawn. Review change: Jobs links to V11 Job list, where
 * they open from (it was plain text, then "Go-live checklist" while the checklist's card was the way in).
 */
export function ProJobsBreadcrumb({ current }: { current: string }) {
  const from = useProFrom();
  return <ConsoleBreadcrumb parent="Jobs" parentTo={`${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`} current={current} />;
}

/** Greyed-out sections, except the one the page sits in */
function proNavDisabled(active?: VendorNavKey) {
  return PRO_NAV_DISABLED.filter((k) => k !== active);
}

/**
 * Web page in the pro app: the vendor side nav (`active`, default Account) in the same centred 1024 area as the other signed-in
 * pages, then breadcrumb, h1, subtitle and optional header buttons (`actions`). The logo opens the go-live checklist (V07), the pro's home for now.
 */
export function ProAppWebPage({
  active = 'account',
  title,
  subtitle,
  breadcrumb,
  actions,
  children,
  className,
}: {
  /** The highlighted nav item; 'help' highlights the Help row at the bottom instead (on Help and support, V28) */
  active?: VendorNavKey | 'help';
  title: string;
  subtitle: ReactNode;
  breadcrumb: ReactNode;
  /** Buttons on the right of the header row */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const paths = useProNavPaths();
  const from = useProFrom();
  const onHelp = active === 'help';
  const navActive = onHelp ? undefined : active;
  return (
    <div className={['hc-web-shell hc-web-shell--app hc-web-shell--page hc-pro-app', className].filter(Boolean).join(' ')}>
      <div className="hc-web-shell__navcol">
        <VendorWebSideNav
          active={navActive}
          helpActive={onHelp}
          paths={paths}
          disabled={proNavDisabled(navActive)}
          disabledTitle={NOT_BUILT}
          // Review change: opens Today (V08), the pro's home, keeping ?from= (it opened the go-live checklist and dropped
          // ?from=, so the signed-in pro saw the new pro's "In review" checklist)
          logoTo={`${screenPath('V08', 'pro')}${from ? `?from=${from}` : ''}`}
          // Review change: opens the pro's own Help and support (V28); it opened the homeowner help page as a visitor
          helpTo={`${screenPath('V28', 'pro')}${from ? `?from=${from}` : ''}`}
          className="hc-web-shell__nav"
        />
      </div>
      <main className="hc-web-shell__main hc-pro-app__main">
        <div className="hc-pro-web__head">
          <div className="hc-pro-web__title">
            {breadcrumb}
            <h1 className="hc-h2">{title}</h1>
            <p className="hc-medium hc-muted">{subtitle}</p>
          </div>
          {actions && <div className="hc-pro-web__actions">{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}

/** Phone page in the pro app: app bar (back, none without `onBack`: a tab's main page), content, HC/Vendor Tab Bar (`active`, default Account) */
export function ProAppMobilePage({
  active = 'account',
  appTitle,
  onBack,
  bottom,
  children,
}: {
  active?: VendorNavKey;
  appTitle: string;
  onBack?: () => void;
  /** Sticky bottom actions in place of the tab bar (V39 draws Send appeal there) */
  bottom?: ReactNode;
  children: ReactNode;
}) {
  const paths = useProNavPaths();
  return (
    <MobileShell
      className="hc-pro-mobile"
      background="page"
      header={onBack ? { title: appTitle, onBack } : { title: appTitle, showBack: false }}
      bottom={bottom ?? <VendorTabBar active={active} paths={paths} disabled={proNavDisabled(active)} disabledTitle={NOT_BUILT} />}
    >
      {children}
    </MobileShell>
  );
}
