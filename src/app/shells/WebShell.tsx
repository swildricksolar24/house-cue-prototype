import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SectionNavConfig } from '../../components/SectionNav/SectionNav';
import { menuKeyBlocked, useSectionLayout } from './sectionLayout';
import { useAutoSectionMenu } from './sectionMenus';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Logo } from '../../components/Logo/Logo';
import { Radio } from '../../components/Radio/Radio';
import { homeownerSinglePropertyMenu, roleNavItems, type AppRole, type NavItem, type RoleNavKey } from '../../components/TabBar/TabBar';
import { useSingleProperty } from '../prototype/HomeContext';
import { WebSideNav } from '../../components/WebSideNav/WebSideNav';
import { WebTopBar, type WebTopBarType } from '../../components/WebTopBar/WebTopBar';
import { AGENT_PAUSED, useAgentPaused } from '../prototype/agentPaused';
import { useAccounts } from '../prototype/accounts';
import { useCurrentHome } from '../prototype/HomeContext';
import { AutoBreadcrumb, TitleBack } from './AutoBreadcrumb';
import { BreadcrumbBackContext } from '../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { useHistoryBack } from '../prototype/historyBack';
import { toggleSideNav, useSideNavMode } from '../prototype/sideNavMode';
import { HomePicker } from './HomePicker';
import { ReceivedInvite } from './ReceivedInvite';
import { SetupActions, SetupBackButton, SetupTracker, useSetupEdits, useSetupFlow, useSetupTitle } from './SetupFlow';
import { MenuButton, SiteMenu, type SiteMenuLink } from './SiteMenu';
import { WhoUsesDialog } from './WhoUsesDialog';
import {
  disabledNavFor,
  emergencyDisabled,
  homeownerPaths,
  logoPaths,
  NOT_BUILT,
  rolePaths,
  topBarPaths,
  useMenuPaths,
  utilityPaths,
} from './navPaths';
import { SiteFooter } from './SiteFooter';
import { SideNavSearchButton } from './SideNavSearch';
import { AccountSwitcher } from './AccountSwitcher';
import { SideNavTools, SideNavTop } from './SideNavTools';
import { PRO_NETWORK_KEYS, useTenantPros } from './proNetwork';
import type { NewsKey } from './navNews';
import { useQuotesToReview } from '../screens/homeowner/_quotes';
import { useSuggestionsWaiting } from '../screens/homeowner/_task-suggestions';
import { screenPath } from '../prototype/journeys';
import { useEmbedded } from './Embedded';
import { AskAgent, AskAgentFab } from './AskAgent';
import { ConvoDock } from '../messages/ConvoDock';
import './shells.css';

type WebShellProps<R extends AppRole = 'homeowner'> = {
  /**
   * - "app": signed-in app with the 248px HC/Web Side Nav (needs `nav`)
   * - "onboarding" / "marketing": HC/Web Top Bar over the page
   */
  layout?: 'app' | WebTopBarType;
  role?: R;
  /** Active side-nav item (layout "app") */
  nav?: RoleNavKey[R];
  /** Content width: "full" fills the area; "narrow" centres a 640px column (onboarding forms); review change: "read"
   *  keeps a page that is only text to read to 800px, at the left (forms fill the width, with their fields in a grid) */
  width?: 'full' | 'narrow' | 'read';
  /** Page background: page (default) or card */
  background?: 'page' | 'card';
  children: ReactNode;
  className?: string;
  /**
   * Review change: the section menu beside the main one (shells/sectionLayout.tsx): a property's page passes its own;
   * Find a Pro and Settings get theirs from shells/sectionMenus.tsx. null: none, even there.
   */
  section?: SectionNavConfig | null;
  /** Review change: false hides the automatic breadcrumb (AutoBreadcrumb), e.g. Recommend a Pro opened from My Pros */
  crumb?: boolean;
};

/**
 * Home switcher inside the phone-width ☰ menu (review change): the address card opens the account's homes right
 * below it, inside the menu, instead of closing the menu for a separate picker. Picking a home makes it current and
 * folds the list back up (the menu stays open); "Manage homes" goes to C38.
 */
function MenuHomeSwitcher({ onManage }: { onManage: () => void }) {
  // Review change: inactive properties aren't offered here (Properties lists them)
  const { home, activeHomes: homes, setHomeId } = useCurrentHome();
  const [open, setOpen] = useState(false);
  return (
    <div className="hc-web-shell__menu-home">
      <button
        type="button"
        className={`hc-web-shell__menu-switcher${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls="hc-menu-homes"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="hc-small hc-muted">Home</span>
        <span className="hc-medium-semibold hc-web-shell__menu-switcher-value">
          {`${home.address}, ${home.city}`}
          <span className="hc-web-shell__menu-switcher-caret" aria-hidden>
            ▾
          </span>
        </span>
      </button>
      {open && (
        <div id="hc-menu-homes" className="hc-web-shell__menu-homes">
          <div className="hc-home-picker__list" role="radiogroup" aria-label="Your homes">
            {homes.map((h) => (
              <Radio
                key={h.id}
                name="menu-current-home"
                value={h.id}
                checked={h.id === home.id}
                onChange={() => {
                  setHomeId(h.id);
                  setOpen(false);
                }}
                label={
                  <span className="hc-home-picker__option">
                    <span className="hc-medium-semibold">
                      {h.address}, {h.city}
                    </span>
                    <span className="hc-small hc-muted">{h.meta}</span>
                  </span>
                }
              />
            ))}
          </div>
          <Button variant="secondary" fullWidth onClick={onManage}>
            Manage homes
          </Button>
        </div>
      )}
    </div>
  );
}

/** Web 1440×900 layout: side nav + content for the signed-in app, or top bar + content for onboarding/marketing. */
export function WebShell<R extends AppRole = 'homeowner'>({
  layout = 'app',
  role,
  nav,
  width = 'full',
  background = 'page',
  children,
  className,
  section: sectionProp,
  crumb = true,
}: WebShellProps<R>) {
  const navigate = useNavigate();
  // Review change: the agent is paused (the shortcuts panel's switch; Emergency ?state=paused turns it on)
  const agentPaused = useAgentPaused();
  const { home } = useCurrentHome();
  // Review change: with more than one account (joined by invite), Switch account opens Choose an account
  const { hasOthers } = useAccounts();
  const [picking, setPicking] = useState(false);
  // Review change: at phone width the side menu (signed in) and the top bar's links (landing and top-bar pages) fold
  // into a ☰ that opens the same full-screen menu as the mobile landing page (SiteMenu)
  const [menuOpen, setMenuOpen] = useState(false);
  // Review change: the side menu folds to its icons (its panel button at the bottom, or the [ key), or opens over the
  // page on hover (Settings → Side menu); remembered on this browser (prototype/sideNavMode.ts)
  const navMode = useSideNavMode();
  const navCollapsed = navMode !== 'open';
  useEffect(() => {
    if (layout !== 'app') return;
    const onKey = (e: KeyboardEvent) => {
      // Not while typing or while a pop-up is open
      if (e.key !== '[' || menuKeyBlocked(e)) return;
      e.preventDefault();
      toggleMainRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layout]);
  // Review change: the signed-out top bar's Get started (and its phone-width menu's) opens the Who uses HouseCue pop-up,
  // as the landing page's Get started free does; it went to the homeowner sign-up
  const [whoOpen, setWhoOpen] = useState(false);
  const r = (role ?? 'homeowner') as AppRole;
  // Review change: setup steps opened from the C08 checklist keep Home highlighted in the menu, whichever section the
  // screen belongs to (Agent preferences, Payments, …)
  const { fromSetup } = useSetupFlow();
  // Review change: a page opened from Settings (?from=settings) sits under Account (menu and breadcrumb), e.g. a connection
  // page that is also a setup step. Review change: the homeowner's Settings is its own menu item now, so theirs sit under
  // Settings; a page opened from their Account (?from=account, e.g. Billing) sits under Account
  const query = new URLSearchParams(useLocation().search);
  const from = query.get('from');
  // Review change: Settings and Account are one menu item again (Account)
  const fromNav = from === 'settings' || from === 'account' ? 'account' : null;
  // Review change: Projects' Quotes view (C40 ?view=quotes) is Your Pro Network's Quotes
  const quotesView = nav === 'jobs' && query.get('view') === 'quotes';
  const activeNav = fromSetup && r === 'homeowner' ? 'home' : fromNav ? (fromNav as RoleNavKey[R]) : quotesView ? ('quotes' as RoleNavKey[R]) : nav;
  // Review change: a homeowner with one property gets the shorter menu (homeownerSinglePropertyMenu): Property above Find a
  // Pro, no Overview section; Property opens that property's page. The all-properties Appliances, Plan, Projects and
  // Documents pages, when reached another way, highlight Property.
  const singleProperty = useSingleProperty();
  const single = r === 'homeowner' && singleProperty;
  const menuPaths = useMenuPaths(r);
  // Review change: with two or more properties the Properties section's first item reads List (was Properties; the
  // section heading names them); the others cover every property.
  // The phone tab bar keeps Property and Tasks
  const plural: Record<string, string> = { house: 'List' };
  const navItems = (single ? homeownerSinglePropertyMenu : r === 'homeowner' ? roleNavItems.homeowner.map((i) => ({ ...i, label: plural[i.key] ?? i.label })) : roleNavItems[r]) as NavItem<RoleNavKey[R]>[];
  const highlight = (single && ['appliances', 'plan', 'jobs', 'budget', 'documents'].includes(activeNav ?? '') ? 'house' : activeNav) as RoleNavKey[R] | undefined;
  // Review change: Dashboard, Agent, Messages and Calendar are icons in a row above the logo (SideNavTop); Help and
  // Account are icons at the bottom (SideNavTools: Help, Explainer, Settings, Dark). The ☰ menu at phone width keeps them
  // all. A landlord's Dashboard is Portfolio; a tenant sees Your Pro Network only when their landlord allows it.
  const topKeys: string[] = r === 'landlord' ? ['portfolio', 'messages'] : ['home', 'agent', 'messages', 'calendar'];
  const bottomKeys = ['help', 'account'];
  const tenantPros = useTenantPros();
  const hidden = (k: string) => topKeys.includes(k) || bottomKeys.includes(k) || (r === 'tenant' && !tenantPros && PRO_NETWORK_KEYS.includes(k));
  const sideItems = navItems.filter((i) => !hidden(i.key)).map((i, n, all) => ({ ...i, dividerAfter: n === all.length - 1 ? false : i.dividerAfter }));
  const quotesToReview = useQuotesToReview();
  // Review change: the main menu's Suggestions (two or more properties) shows how many wait
  const suggestionsWaiting = useSuggestionsWaiting();
  // Review change: the homeowner's Emergency is Report Emergency on a property's Details (a high-priority project)
  const sideEmergency = r !== 'homeowner';
  // Setup steps: Save turns on once something on the page is edited
  const setupEdits = useSetupEdits();
  // …and the page title gets the step number in a circle
  const setupTitle = useSetupTitle();
  const embedded = useEmbedded();
  // Review change: Back on every signed-in page: the arrow at the start of its breadcrumb, or before its title when it has
  // none (TitleBack). It goes to the previous page, or the user's home page when there isn't one (prototype/historyBack.ts).
  // Setup steps keep their own Back and Save, so none there.
  // Review change: no Back on the menu's own pages (Dashboard, Property, Appliances, Settings, …): only on pages under them
  const section = activeNav ?? (r === 'landlord' ? 'portfolio' : 'home');
  const navPathList = Object.values(rolePaths[r] as Record<string, string>);
  const sectionPath = (rolePaths[r] as Record<string, string>)[section];
  const history = useHistoryBack({
    basePaths: navPathList,
    // Review change: with one property there's no Properties list: Property opens that property's page, so none of its
    // tabs has Back (with two or more, ?tab= tells a property's page from the list)
    strict: r === 'homeowner' && !single ? [homeownerPaths.house] : [],
    fallback: sectionPath,
  });
  const pageBack = layout === 'app' && !fromSetup && history.show ? history.goBack : null;
  // Review change: the section menu (a property, Find a Pro, Settings): only one of the two menus is open at a time
  const autoSection = useAutoSectionMenu(r, activeNav as string | undefined);
  const sectionMenu = layout === 'app' && !embedded ? (sectionProp !== undefined ? sectionProp : autoSection.menu) : null;
  const sectionLayout = useSectionLayout(sectionMenu, { collapsed: navCollapsed, toggle: toggleSideNav });
  const mainCollapsed = sectionLayout.mainCollapsed;
  const toggleMainRef = useRef(sectionLayout.toggleMain);
  toggleMainRef.current = sectionLayout.toggleMain;
  // Review change: a page that is only text to read keeps a readable width on a wide window
  const readWidth = layout === 'app' && width === 'read';
  const classes = ['hc-web-shell', `hc-web-shell--${layout}`, readWidth && 'hc-web-shell--read', `hc-web-shell--${background}`, layout === 'app' && mainCollapsed && 'hc-web-shell--nav-collapsed', layout === 'app' && sectionLayout.className, className].filter(Boolean).join(' ');
  const content = (
    <BreadcrumbBackContext.Provider value={pageBack}>
    <main
      className={[`hc-web-shell__main hc-web-shell__main--${width}`, layout === 'app' && setupTitle.className].filter(Boolean).join(' ')}
      style={layout === 'app' ? setupTitle.style : undefined}
      {...setupEdits.handlers}
    >
      {/* Review change: setup screens opened from the C08 checklist (signed-in pages only) get "Back to dashboard" and
          the step tracker on top, Cancel / Save at the bottom (SetupFlow.tsx) */}
      {/* Review change: a breadcrumb on every signed-in page (AutoBreadcrumb.tsx): a main menu page shows its name, any
          other page <section> / <title>; pages with their own breadcrumb keep it. Plan sub pages show Plan / <title>
          (was a Back to plan button) */}
      {layout === 'app' && crumb && <AutoBreadcrumb role={r} section={section} sectionPath={sectionPath} />}
      {layout === 'app' && <SetupBackButton />}
      {layout === 'app' && <SetupTracker variant="web" />}
      {children}
      {layout === 'app' && <SetupActions variant="web" edited={setupEdits.edited} />}
      {layout === 'app' && <TitleBack onBack={history.goBack} hidden={!pageBack} />}
    </main>
    </BreadcrumbBackContext.Provider>
  );

  // Review change: shown inside another page (Embedded.tsx): just the content, no side nav, breadcrumb or footer
  if (embedded) return <div className={['hc-embedded', className].filter(Boolean).join(' ')}>{children}</div>;

  if (layout !== 'app') {
    return (
      <div className={classes}>
        {/* Review change: no language picker in the prototype's top bar */}
        {/* Review change: no Log in while onboarding (onboarding-style top bar); the landing and top-bar pages keep it */}
        <WebTopBar
          type={layout}
          paths={topBarPaths}
          showLanguage={false}
          hideLogin={layout === 'onboarding'}
          onGetStarted={() => setWhoOpen(true)}
        />
        {layout === 'marketing' && (
          <>
            <div className="hc-web-shell__mbar">
              <Link to={topBarPaths.home} className="hc-web-shell__mbar-logo" aria-label="HouseCue home">
                <Logo />
              </Link>
              <MenuButton open={menuOpen} onClick={() => setMenuOpen(true)} controls="hc-shell-menu" />
            </div>
            {menuOpen && (
              <SiteMenu
                id="hc-shell-menu"
                onClose={() => setMenuOpen(false)}
                links={[
                  { label: 'How it works', onClick: () => navigate(topBarPaths.howItWorks) },
                  { label: 'Membership', onClick: () => navigate(topBarPaths.membership) },
                  { label: 'For Pros', onClick: () => navigate(topBarPaths.forPros) },
                  { label: 'Help', onClick: () => navigate(topBarPaths.help) },
                ]}
                actions={
                  <>
                    <Button variant="secondary" size="large" fullWidth onClick={() => navigate(topBarPaths.login)}>
                      Log in
                    </Button>
                    <Button
                      size="large"
                      fullWidth
                      onClick={() => {
                        setMenuOpen(false);
                        setWhoOpen(true);
                      }}
                    >
                      Get started
                    </Button>
                  </>
                }
              />
            )}
          </>
        )}
        {content}
        {whoOpen && <WhoUsesDialog mobile={false} onClose={() => setWhoOpen(false)} />}
        <ReceivedInvite />
      </div>
    );
  }

  // Review change: nav items whose flow isn't built for this role (navDisabled, e.g. the landlord's Home and Plan) and a
  // landlord's Emergency are greyed out and can't be clicked, here and in the ☰ menu
  // Review change: while the agent is paused, Agent is disabled too (tooltip says the agent is paused)
  const disabledNav = disabledNavFor(r, agentPaused);
  const disabledTitle = agentPaused ? AGENT_PAUSED : NOT_BUILT;
  const appLinks: SiteMenuLink[] = navItems.map((item) => ({
    label: item.label,
    current: item.key === highlight,
    disabled: disabledNav.includes(item.key),
    disabledTitle: agentPaused && item.key === 'agent' ? AGENT_PAUSED : undefined,
    onClick: () => navigate((menuPaths as Record<string, string>)[item.key]),
  }));
  if (hasOthers) appLinks.push({ label: 'Switch account', onClick: () => navigate('/accounts') });

  return (
    <div className={classes} style={sectionLayout.style}>
      {/* Review change: the side nav sits in its own column cell, so when you scroll to the end it stops at the footer
          (sticky inside this cell) instead of sliding over it */}
      <div className="hc-web-shell__navcol">
      <WebSideNav
        role={r}
        items={sideItems}
        active={highlight}
        paths={menuPaths}
        disabled={disabledNav}
        disabledTitle={disabledTitle}
        emergencyDisabled={emergencyDisabled[r]}
        switcherValue={r === 'homeowner' ? `${home.address}, ${home.city}` : undefined}
        // Homeowner: pick from the account's homes (dropdown under the card; the card toggles it); landlord / tenant
        // switchers open C38, or Choose an account when you have more than one account (review change)
        onSwitcherClick={() => (r === 'homeowner' ? setPicking((p) => !p) : navigate(hasOthers ? '/accounts' : utilityPaths.homeSwitcher))}
        switcherExpanded={r === 'homeowner' ? picking : undefined}
        // Review change: the account switcher card is hidden in the side nav (Account still lists the accounts; the
        // phone-width ☰ menu keeps its home switcher)
        hideSwitcher
        // Review change: no note under Account any more; the kind of account you're signed in as is on the Prototype
        // shortcuts card (prototype/DemoTools.tsx)
        emergencyTo={utilityPaths.emergency}
        hideEmergency={!sideEmergency}
        logoTo={logoPaths[r]}
        // Review change: a search bar right above Dashboard
        // Review change: the account switcher above it (your home, Pro business, rental company), not for tenants
        // Review change: the search is an icon in the top row now (SideNavSearchButton)
        account={r !== 'tenant' ? <AccountSwitcher collapsed={mainCollapsed} /> : undefined}
        collapsed={mainCollapsed}
        onToggleCollapsed={sectionLayout.toggleMain}
        // Review change: Dashboard, Agent, Messages and Calendar in a row above the logo
        head={
          <SideNavTop
            after={<SideNavSearchButton role={r} />}
            tools={navItems
              .filter((i) => topKeys.includes(i.key))
              .map((i) => ({
                key: i.key,
                label: i.key === 'home' ? 'Dashboard' : i.label,
                icon: i.icon,
                to: (menuPaths as Record<string, string>)[i.key],
                on: i.key === highlight,
                news: i.key === 'messages' && r !== 'homeowner' ? (`messages-${r}` as NewsKey) : i.key === 'messages' || i.key === 'calendar' ? (i.key as NewsKey) : undefined,
                disabled: disabledNav.includes(i.key),
                note: disabledNav.includes(i.key) ? disabledTitle : undefined,
              }))}
          />
        }
        // Review change: Help, Explainer, Settings and Dark icons at the bottom of the menu, before the panel button
        tools={<SideNavTools helpTo={screenPath('C32', r)} helpActive={highlight === ('help' as RoleNavKey[R])} settingsActive={highlight === ('account' as RoleNavKey[R])} />}
        // Review change: Quotes shows how many are waiting for you
        itemCounts={
          r === 'homeowner'
            ? ({
                ...(quotesToReview > 0 ? { quotes: { count: quotesToReview, label: `${quotesToReview} to review` } } : {}),
                ...(suggestionsWaiting > 0 ? { suggestions: { count: suggestionsWaiting, label: `${suggestionsWaiting} waiting` } } : {}),
              } as Partial<Record<RoleNavKey[AppRole], { count: number; label: string }>>)
            : undefined
        }
        hoverExpand={navMode === 'hover'}
        toggleShortcut="["
        className="hc-web-shell__nav"
      />
      </div>
      {sectionLayout.column}
      {sectionProp === undefined && autoSection.panel}
      <div className="hc-web-shell__mbar">
        <Link to={logoPaths[r]} className="hc-web-shell__mbar-logo" aria-label="HouseCue home">
          <Logo />
        </Link>
        <MenuButton open={menuOpen} onClick={() => setMenuOpen(true)} controls="hc-shell-menu" />
      </div>
      {menuOpen && (
        <SiteMenu
          id="hc-shell-menu"
          onClose={() => setMenuOpen(false)}
          top={
            <>
              {/* Review change: the account switcher, as at the top of the side menu */}
              {r !== 'tenant' && <AccountSwitcher />}
              {r === 'homeowner' && (
                <MenuHomeSwitcher
                  onManage={() => {
                    setMenuOpen(false);
                    navigate(utilityPaths.homeSwitcher);
                  }}
                />
              )}
            </>
          }
          links={appLinks}
          actions={
            sideEmergency && (
            <Button
              variant="secondary"
              size="large"
              fullWidth
              className="hc-site-menu__emergency"
              leadingIcon="caution"
              disabled={emergencyDisabled[r]}
              title={emergencyDisabled[r] ? NOT_BUILT : undefined}
              onClick={() => navigate(utilityPaths.emergency)}
            >
              Emergency
            </Button>
            )
          }
        />
      )}
      {content}
      {/* Review change: the landing page's footer across the bottom of every signed-in web page, under both the side nav
          and the content; the side nav runs down into it */}
      <footer className="hc-app-footer">
        <SiteFooter />
      </footer>
      {/* Review change: an invite from another home's owner (prototype shortcuts → Receive an invite) */}
      <ReceivedInvite />
      {/* Review change: Ask Agent, the floating agent icon at the bottom right, and its chat panel (it stays open between
          pages); no longer in the side menus */}
      {activeNav !== 'agent' && <AskAgent />}
      {activeNav !== 'agent' && !fromSetup && <AskAgentFab fixed />}
      {/* Review change: a conversation opened from this page, docked above the agent icon (messages/ConvoDock.tsx) */}
      {!fromSetup && <ConvoDock />}
      {picking && (
        <HomePicker
          variant="dropdown"
          anchor={document.querySelector<HTMLElement>('.hc-web-shell__nav .hc-side-nav__switcher')}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
