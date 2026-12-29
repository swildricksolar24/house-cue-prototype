import { isValidElement, useEffect, type CSSProperties, type ReactNode } from 'react';
import { menuKeyBlocked, useSectionLayout } from '../../shells/sectionLayout';
import { useProSectionMenu } from './_pro-menus';
import { useHistoryBack } from '../../prototype/historyBack';
import { TitleBack } from '../../shells/AutoBreadcrumb';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Chip } from '../../../components/Chip/Chip';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { ListRow } from '../../../components/ListRow/ListRow';
import { BreadcrumbBackContext, ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { VendorTabBar, type VendorNavKey } from '../../../components/VendorTabBar/VendorTabBar';
import { VendorWebSideNav } from '../../../components/VendorWebSideNav/VendorWebSideNav';
import { HelpMenuButton } from '../../shells/HelpMenu';
import { useFlow } from '../../prototype/flow';
import { getNewProBusiness, isNewUser, startNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { screenPath, stepPath } from '../../prototype/journeys';
import { MobileShell } from '../../shells/MobileShell';
import { NOT_BUILT } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import { ConvoDock } from '../../messages/ConvoDock';
import { AccountSwitcher } from '../../shells/AccountSwitcher';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { StickyTitle } from '../homeowner/_sticky-title';
import './_pro-signup.css';

/**
 * Shared layout for the pro (vendor) sign-up and go-live screens, J2 "Join & plan / Verification / Profile, area, rates
 * & availability" (V27, V01–V07). Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 *
 * Web (Figma 1440×900): HC/Web Top Bar (onboarding; marketing on V27), then a centred 1024px column (same column as the
 * landing page): breadcrumb, header row (h1 + subtitle, optional buttons on the right), then the screen's cards.
 * Mobile: HC/App Bar (title), content, HC/Bottom Actions.
 *
 * Review change (review decision): the sign-up is one step (V01). The rest (V02–V06, V53 Choose your plan, V46 Vetting
 * fee) moved onto the Account page: V01 signs the new pro in and opens Account (V24), whose "Finish setting up" row opens
 * the Go-live checklist (V07); each step opens from the checklist, inside the pro app (web: side nav, Account active;
 * phone: a back arrow, no tab bar), and its Continue marks it done and comes back to the checklist. No stepper.
 *
 * Breadcrumb (web): the path the pro took, carried in ?from=:
 * - V27 / V01: from=for-pros came from the landing page's For Pros page (Join as a pro) → "For pros" links back there;
 *   otherwise "For pros" is the pro landing page V27
 * - the checklist: "Account / Go-live checklist"; a step: "Account / Go-live checklist / <page>"
 */

/**
 * The account setup steps, in order (review change: were sign-up steps 2–9 with a stepper; now opened from the go-live
 * checklist, V07, on the Account page)
 */
export const PRO_SETUP_STEPS = [
  { code: 'V02', title: 'License and insurance' },
  { code: 'V03', title: 'Background check' },
  { code: 'V04', title: 'Trades, area and pricing' },
  { code: 'V05', title: 'Working hours' },
  { code: 'V06', title: 'Legal, payouts and tax' },
  { code: 'V53', title: 'Plan' },
  { code: 'V46', title: 'Vetting fee' },
] as const;
const SETUP_CODES: string[] = PRO_SETUP_STEPS.map((s) => s.code);
/** Pages that live on the Account page: the checklist and its steps */
const isAccountSetupPage = (code: string) => code === 'V07' || SETUP_CODES.includes(code);

/**
 * A pro who just joined at V01 is "setting up": the steps they have finished (sessionStorage, prototype only). Starts at
 * V01's Continue; any sign-in or sign-out (accounts.setSignedInAs) ends it, so the Pro Demo sees the approved account.
 */
const SETUP_KEY = 'hc-pro-setup';
/** Review change: the new pro (prototype/newUser.ts) is the one setting up; this key keeps which steps are done */
export function startProSetup() {
  startNewUser('pro');
  try {
    sessionStorage.setItem(SETUP_KEY, '[]');
    // Review change: a pro who just joined hasn't picked a plan yet
    sessionStorage.removeItem(PLAN_KEY);
  } catch {
    /* private mode */
  }
}
export function inProSetup(): boolean {
  return isNewUser('pro');
}
export function proSetupDone(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(SETUP_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function markProSetupDone(code: string) {
  if (!inProSetup()) return;
  const done = proSetupDone();
  if (done.includes(code)) return;
  try {
    sessionStorage.setItem(SETUP_KEY, JSON.stringify([...done, code]));
  } catch {
    /* private mode */
  }
}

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
 * "Finish setting up": while a new pro is setting up, the way into the go-live checklist and its steps. On Today (V08,
 * where a new pro lands, review change) and on Account (V24).
 */
export function ProSetupCard() {
  const { keep } = useProNav();
  if (!inProSetup()) return null;
  const done = proSetupDone().length;
  return (
    <ProCard title="Finish setting up">
      <p className="hc-small hc-muted">Add your license, insurance, services, hours, payouts and plan to go live.</p>
      <Link className="hc-pro-row-link" to={`${screenPath('V07', 'pro')}${keep}`}>
        <ListRow icon="tasks" title="Go-live checklist" description={`${done} of ${PRO_SETUP_STEPS.length} steps done`} />
      </Link>
    </ProCard>
  );
}

/** The tabs' names, for ProNotLivePage's breadcrumb on a page inside a tab */
const PRO_TAB_LABELS: Record<VendorNavKey, string> = {
  today: 'Today',
  requests: 'Requests',
  jobs: 'Jobs',
  people: 'People',
  earnings: 'Earnings',
  account: 'Account',
};

/**
 * A tab's main page for a new pro who isn't live yet (review change): the tab's title, nothing in it, and a note with
 * Finish setting up (opens the go-live checklist, V07). Requests (V09), Jobs (V11) and Earnings (V16) show it instead
 * of the Pro Demo's sample data while the pro is setting up.
 * Review change: `subPage` is for a page inside the tab (a request's quote, a job's messages…), which a new pro has
 * nothing for either: breadcrumb "<Tab> / <title>" and a back arrow on the phone, both to the tab's main page.
 */
export function ProNotLivePage({
  active,
  title,
  subtitle,
  emptyTitle,
  body,
  subPage = false,
}: {
  active: VendorNavKey;
  title: string;
  subtitle: string;
  emptyTitle: string;
  body: string;
  subPage?: boolean;
}) {
  const navigate = useNavigate();
  const { keep } = useProNav();
  const { device } = usePrototype();
  const paths = useProNavPaths();
  const tabTo = paths[active];
  const note = (
    <StateBlock
      title={emptyTitle}
      body={body}
      actionLabel="Finish setting up"
      onAction={() => navigate(`${screenPath('V07', 'pro')}${keep}`)}
    />
  );
  if (device === 'mobile') {
    return (
      <ProAppMobilePage active={active} appTitle={title} onBack={subPage && tabTo ? () => navigate(tabTo) : undefined}>
        <h1 className="hc-visually-hidden">{title}</h1>
        {note}
      </ProAppMobilePage>
    );
  }
  return (
    <ProAppWebPage
      active={active}
      title={title}
      subtitle={subtitle}
      breadcrumb={
        subPage ? (
          <ConsoleBreadcrumb parent={PRO_TAB_LABELS[active]} parentTo={tabTo} current={title} />
        ) : (
          <ConsoleBreadcrumb parent={title} current={null} />
        )
      }
    >
      {note}
    </ProAppWebPage>
  );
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
  const code = flow.step.code;
  const checklist = `${screenPath('V07', 'pro')}${keep}`;
  return {
    // Review change: a setup step's Continue marks it done and goes back to the checklist; its Back goes to the
    // checklist; the checklist's Back goes to Account
    next: () => {
      if (SETUP_CODES.includes(code)) {
        markProSetupDone(code);
        return navigate(checklist);
      }
      if (code === 'V07') return navigate(`${screenPath('V53', 'pro')}${keep}`);
      return navigate(`${flow.nextPath ?? checklist}${keep}`);
    },
    back: () => {
      if (SETUP_CODES.includes(code)) return navigate(checklist);
      if (code === 'V07') return navigate(`${screenPath('V24', 'pro')}${keep}`);
      return flow.backPath ? navigate(`${flow.backPath}${keep}`) : navigate(-1);
    },
    /** Step n of the pro journey (1 = V27 landing, 2 = V01 …) */
    step: (n: number) => navigate(`${stepPath('pro-sign-up', n, 'pro')}${keep}`),
    /** A pro screen by its code, wherever it sits in the order (e.g. V02 for Upload renewal) */
    screen: (code: string) => navigate(`${screenPath(code, 'pro')}${keep}`),
    keep,
  };
}

/**
 * V27: "Home / For pros"; V01: "For pros / Join HouseCue as a pro". The checklist and its steps sit on the Account page
 * (review change): "Account / Go-live checklist" and "Account / Go-live checklist / <page>".
 */
function ProBreadcrumb({ current }: { current: string }) {
  const from = useProFrom();
  const { keep } = useProNav();
  const code = useFlow().step.code;
  const account = `${screenPath('V24', 'pro')}${keep}`;
  if (code === 'V07') return <ConsoleBreadcrumb parent="Account" parentTo={account} current={current} />;
  if (SETUP_CODES.includes(code))
    return (
      <ConsoleBreadcrumb
        parent="Account"
        parentTo={account}
        trail={[{ label: 'Go-live checklist', to: `${screenPath('V07', 'pro')}${keep}` }]}
        current={current}
      />
    );
  if (code === 'V27') return <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C39', 'homeowner')} current="For pros" />;
  return <ConsoleBreadcrumb parent="For pros" parentTo={forProsPath(from)} current={current} />;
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
  const code = useFlow().step.code;
  // Review change: the checklist and its steps are on the Account page: the pro app (side nav, Account active)
  if (isAccountSetupPage(code))
    return (
      <ProAppWebPage
        title={title}
        subtitle={subtitle}
        breadcrumb={<ProBreadcrumb current={title} />}
        actions={actions}
        className={['hc-pro-setup', className].filter(Boolean).join(' ')}
      >
        {children}
      </ProAppWebPage>
    );
  // Review change (review decision): on V01 the title and subtitle are centred over the one column of cards
  const centred = code === 'V01';
  return (
    <WebShell layout={topBar} className={['hc-pro-web', centred && 'hc-pro-web--centred', className].filter(Boolean).join(' ')}>
      {centred && (
        <div className="hc-pro-web__top">
          <ProBreadcrumb current={title} />
        </div>
      )}
      <div className="hc-pro-web__head">
        <div className="hc-pro-web__title">
          {!centred && <ProBreadcrumb current={title} />}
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
export function ProStack({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="hc-pro-web__stack">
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

/** Mobile page: app bar (title, back), content, bottom actions. Review change: no step counter or stepper (the sign-up is one step) */
export function ProMobilePage({
  appTitle,
  bottom,
  children,
  className,
}: {
  appTitle: string;
  bottom?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const nav = useProNav();
  return (
    <MobileShell
      className={['hc-pro-mobile', 'hc-pro-signup-mobile', className].filter(Boolean).join(' ')}
      header={{
        title: appTitle,
        onBack: nav.back,
        // Review change: the sign-up steps keep their own order (previous step), not browser history
        backInPage: true,
      }}
      bottom={bottom}
    >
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

/** A cell's text for search, sort and filter: text and numbers as they are, a pill by its label, an element by its text */
export function proCellText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(proCellText).join(' ').trim();
  if (isValidElement(node)) {
    const props = node.props as { label?: unknown; children?: ReactNode };
    if (typeof props.label === 'string') return props.label;
    return proCellText(props.children);
  }
  return '';
}

/** Columns offered in the Filter menu by default (categories, not names, money or dates) */
const PRO_FILTER_HEADS = ['Status', 'Type', 'Role', 'Area', 'Plan', 'Tax year', 'Background', 'Trade', 'Metro', 'With'];
/** Columns that hold only buttons: they stay put and aren't sorted */
const PRO_ACTION_HEADS = ['', 'Action', 'Next'];

/**
 * Data table inside a card (Figma "table": tint header, bordered rows).
 * Review change: through the shared DataTable, so every pro table can be searched, sorted by a column, filtered (the
 * category columns, PRO_FILTER_HEADS, or `filter`) and have its columns dragged into another order. Cells keep what
 * the screen passes; their text (proCellText) is what's searched and sorted. `id` keeps the column order per table
 * (default: from the page's address and the headers, so it's unique per screen), `label` names the rows ("Search
 * jobs"; default: from the first header). Column classes (the bold first column) stay with a dragged column.
 */
export function ProTable({
  head,
  rows,
  id,
  label,
  filter,
  tools,
}: {
  head: string[];
  rows: ReactNode[][];
  id?: string;
  label?: string;
  filter?: string[];
  tools?: boolean;
}) {
  type Row = { i: number; cells: ReactNode[] };
  const list: Row[] = rows.map((cells, i) => ({ i, cells }));
  const noun = ['When', 'Date'].includes(head[0]) && head[1] ? head[1] : head[0];
  const rowsLabel = label ?? (noun === 'Name' ? 'people' : `${(noun || 'row').toLowerCase()}s`);
  const filters = filter ?? PRO_FILTER_HEADS;
  // The page's address and the headers: tables with the same headers on different screens (V10, V61, _pro-standing)
  // keep their own column order
  const { pathname } = useLocation();
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (
    <DataTable<Row>
      id={id ?? `${slug(pathname)}:${slug(head.filter(Boolean).join('-'))}`}
      label={rowsLabel}
      rows={list}
      rowKey={(r) => String(r.i)}
      wrapClassName="hc-pro-table"
      tools={tools}
      columns={head.map((h, j) => {
        const action = PRO_ACTION_HEADS.includes(h);
        const hasText = !action && list.some((r) => proCellText(r.cells[j]) !== '');
        return {
          key: `c${j}`,
          label: h,
          className: j === 0 ? 'hc-medium-semibold' : 'hc-medium',
          fixed: action || undefined,
          filter: filters.includes(h),
          value: hasText ? (r: Row) => proCellText(r.cells[j]) : undefined,
          render: (r: Row) => r.cells[j],
        };
      })}
    />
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
    // Review change: People, everyone at the properties the pro works at (_pro-people.tsx)
    people: `${screenPath('V11', 'pro')}?view=people${from ? `&from=${from}` : ''}`,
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
  stickyTitle,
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
  /** Review change: the title and what's beside it stay at the top, above the page's tabs (a job, as on the homeowner's project) */
  stickyTitle?: boolean;
}) {
  const paths = useProNavPaths();
  const from = useProFrom();
  const onHelp = active === 'help';
  const navActive = onHelp ? undefined : active;
  // Review change: Back, as on the other signed-in pages (WebShell): the arrow at the start of the breadcrumb, or before
  // the title when there's none; the previous page, else Today (prototype/historyBack.ts)
  // Review change: none on the pro menu's own pages, as on the other signed-in pages
  const history = useHistoryBack({ basePaths: Object.values(paths) as string[] });
  const pageBack = history.show ? history.goBack : null;
  // Review change: Jobs, Earnings and Account have their own side menu beside the main one (_pro-menus.tsx); only one is
  // open at a time (the main menu folds to its icons; shells/sectionLayout.tsx). [ opens or folds the main menu there
  const sectionMenu = useProSectionMenu(active);
  const layout = useSectionLayout(sectionMenu, { collapsed: false, toggle: () => {} });
  useEffect(() => {
    if (!layout.sectioned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '[' || menuKeyBlocked(e)) return;
      e.preventDefault();
      layout.toggleMain();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layout.sectioned, layout.toggleMain]);
  return (
    <BreadcrumbBackContext.Provider value={pageBack}>
    <div
      className={['hc-web-shell hc-web-shell--app hc-web-shell--page hc-pro-app', layout.sectioned && layout.mainCollapsed && 'hc-web-shell--nav-collapsed', layout.className, className].filter(Boolean).join(' ')}
      style={layout.style}
    >
      <div className="hc-web-shell__navcol">
        <VendorWebSideNav
          active={navActive}
          helpActive={onHelp}
          paths={paths}
          // Review change: a new pro sees the business they joined with
          switcherValue={getNewProBusiness() ?? undefined}
          // Review change: the account switcher (shells/AccountSwitcher.tsx) in place of the Business card: the business,
          // and your home account if you have one
          hideSwitcher
          lead={<AccountSwitcher />}
          disabled={proNavDisabled(navActive)}
          disabledTitle={NOT_BUILT}
          // Review change: opens Today (V08), the pro's home, keeping ?from= (it opened the go-live checklist and dropped
          // ?from=, so the signed-in pro saw the new pro's "In review" checklist)
          logoTo={`${screenPath('V08', 'pro')}${from ? `?from=${from}` : ''}`}
          // Review change: opens the pro's own Help and support (V28); it opened the homeowner help page as a visitor
          helpTo={`${screenPath('V28', 'pro')}${from ? `?from=${from}` : ''}`}
          // Review change: Help opens the Help menu (shells/HelpMenu.tsx); Help Center in it opens V28
          help={<HelpMenuButton variant="footer" active={onHelp} />}
          collapsed={layout.sectioned && layout.mainCollapsed}
          onToggleCollapsed={layout.sectioned ? layout.toggleMain : undefined}
          toggleShortcut={layout.sectioned ? '[' : undefined}
          className="hc-web-shell__nav"
        />
      </div>
      {layout.column}
      <main className="hc-web-shell__main hc-pro-app__main">
        {stickyTitle ? (
          <>
            {breadcrumb}
            <StickyTitle className="hc-pro-app__stick">
              <h1 className="hc-h2">{title}</h1>
              {actions}
            </StickyTitle>
            <p className="hc-pro-app__sub hc-medium hc-muted">{subtitle}</p>
          </>
        ) : (
          <div className="hc-pro-web__head">
            <div className="hc-pro-web__title">
              {breadcrumb}
              <h1 className="hc-h2">{title}</h1>
              <p className="hc-medium hc-muted">{subtitle}</p>
            </div>
            {actions && <div className="hc-pro-web__actions">{actions}</div>}
          </div>
        )}
        {children}
        <TitleBack onBack={history.goBack} hidden={!pageBack} />
      </main>
      {/* Review change: a conversation opened from this page (a job's Message), docked at the bottom right (messages/ConvoDock.tsx) */}
      <ConvoDock />
    </div>
    </BreadcrumbBackContext.Provider>
  );
}

/** Phone page in the pro app: app bar (back, none without `onBack`: a tab's main page), content, HC/Vendor Tab Bar (`active`, default Account) */
export function ProAppMobilePage({
  active = 'account',
  appTitle,
  onBack,
  backInPage,
  bottom,
  aboveTabs,
  children,
}: {
  active?: VendorNavKey;
  appTitle: string;
  onBack?: () => void;
  /** Review change: back is a step inside the page (a viewer closing), not the previous page (see MobileShell) */
  backInPage?: boolean;
  /** Sticky bottom actions in place of the tab bar (V39 draws Send appeal there) */
  bottom?: ReactNode;
  /** Above the tab bar (V15's message box) */
  aboveTabs?: ReactNode;
  children: ReactNode;
}) {
  const paths = useProNavPaths();
  return (
    <MobileShell
      className="hc-pro-mobile"
      background="page"
      header={onBack ? { title: appTitle, onBack, backInPage } : { title: appTitle, showBack: false }}
      aboveBottom={aboveTabs}
      bottom={bottom ?? <VendorTabBar active={active} paths={paths} disabled={proNavDisabled(active)} disabledTitle={NOT_BUILT} />}
    >
      {children}
    </MobileShell>
  );
}
