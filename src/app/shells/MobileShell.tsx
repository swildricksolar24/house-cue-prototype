import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar, type AppBarProps } from '../../components/AppBar/AppBar';
import { HomeHeader } from '../../components/HomeHeader/HomeHeader';
import { StatusBar } from '../../components/StatusBar/StatusBar';
import { TabBar, type AppRole, type RoleNavKey } from '../../components/TabBar/TabBar';
import { AGENT_PAUSED, useAgentPaused } from '../prototype/agentPaused';
import { useOptionalFlow } from '../prototype/flow';
import { backOr } from '../prototype/historyBack';
import { useCurrentHome } from '../prototype/HomeContext';
import { useHomeNickname } from '../prototype/homeNickname';
import { HomePicker } from './HomePicker';
import { AskAgent, AskAgentFab } from './AskAgent';
import { ConvoDock } from '../messages/ConvoDock';

/** Screens with no Ask Agent: the Agent page itself, and the ones before you're signed in (sign-up, onboarding, public pages) */
const NO_ASK_AGENT = new Set(['C09', 'C01', 'C02', 'C03', 'C04', 'C06', 'C07', 'C39', 'C41', 'C52', 'C53', 'C55', 'C59', 'C85', 'C94', 'X04', 'X05', 'X08', 'X09', 'X10']);
import { ReceivedInvite } from './ReceivedInvite';
import { SetupActions, SetupTracker, useSetupEdits, useSetupFlow, useSetupTitle } from './SetupFlow';
import { disabledNavFor, NOT_BUILT, useMenuPaths, utilityPaths } from './navPaths';
import { useEmbedded } from './Embedded';
import './shells.css';


type MobileShellProps<R extends AppRole = 'homeowner'> = {
  /**
   * Top of the screen under the status bar:
   * - "home": HC/Home Header (signed-in tabs: home switcher, Emergency, notifications)
   * - an AppBar props object: HC/App Bar (back + title); back defaults to the previous journey step
   * - any node: custom header
   * - omitted: nothing (splash, full-bleed screens)
   */
  header?: 'home' | ShellAppBar | ReactNode;
  /** Role whose tab bar to show. Default homeowner */
  role?: R;
  /** Active tab; when set, the HC/Tab Bar is shown */
  tab?: RoleNavKey[R];
  /** Sticky bottom area, usually <BottomActions>; replaces the tab bar's spot */
  bottom?: ReactNode;
  /** Between the page and the tab bar or bottom actions, under Ask Agent (Messages' message box) */
  aboveBottom?: ReactNode;
  /** Body padding: "default" = 16 top / 24 sides / 24 bottom with 16 gap (as Figma "content"); "none" = edge to edge */
  padding?: 'default' | 'none';
  /** Screen background. Mobile screens use card (white) by default; some use page */
  background?: 'card' | 'page';
  children: ReactNode;
  className?: string;
};

/**
 * Review change: the app bar's back goes to the previous page (browser history), whatever the screen wires it to; the
 * screen's own back (or backTo, or the previous journey step) is used only when there's no page before it in this tab.
 * backInPage keeps the screen's own back for a step inside the page (a form's previous stage, a viewer closing).
 * Setup steps opened from the dashboard checklist keep theirs too.
 */
type ShellAppBar = AppBarProps & { backInPage?: boolean };

function isAppBarProps(h: unknown): h is ShellAppBar {
  return typeof h === 'object' && h !== null && 'title' in h && !('$$typeof' in h);
}

/** Mobile 390×844 layout: status bar, header, scrolling content, tab bar or bottom actions. */
export function MobileShell<R extends AppRole = 'homeowner'>({
  header,
  role,
  tab,
  bottom,
  aboveBottom,
  padding = 'default',
  background = 'card',
  children,
  className,
}: MobileShellProps<R>) {
  const flow = useOptionalFlow();
  const navigate = useNavigate();
  const { fromSetup, backToDashboard } = useSetupFlow();
  const setupEdits = useSetupEdits();
  const setupTitle = useSetupTitle();
  const { home } = useCurrentHome();
  const [picking, setPicking] = useState(false);
  // Review change: the shortcuts panel's Agent paused switch greys out the Agent tab
  const agentPaused = useAgentPaused();
  // Review change: the home's nickname (My Home, Property tab) shows in the home header in place of the address when set
  const nickname = useHomeNickname();
  const r = (role ?? 'homeowner') as AppRole;
  const menuPaths = useMenuPaths(r);
  // Review change: shown inside another page (Embedded.tsx): just the content and its bottom actions, no frame
  const embedded = useEmbedded();
  // Review change: Ask Agent on every signed-in page: not the Agent page, sign-up, onboarding or a setup step
  const askAgent = !fromSetup && tab !== 'agent' && !(flow && NO_ASK_AGENT.has(flow.step.code));
  if (embedded) {
    return (
      <div className={['hc-embedded', className].filter(Boolean).join(' ')}>
        {children}
        {bottom}
      </div>
    );
  }

  let top: ReactNode = null;
  if (header === 'home') {
    top = (
      <HomeHeader
        address={nickname || home.address}
        emergencyTo={utilityPaths.emergency}
        // Review change: the homeowner reports an emergency from a property's Details (Report Emergency)
        hideEmergency
        notificationsTo={utilityPaths.notifications}
        onSwitchHome={() => setPicking(true)}
      />
    );
  } else if (isAppBarProps(header)) {
    // The screen's own back (onBack, backTo), else the previous journey step; on a setup screen opened from the C08
    // checklist (?from=setup) the dashboard. Review change: wrapped in backOr: history first (see ShellAppBar).
    const { backInPage, backTo, onBack, ...bar } = header;
    const own = onBack ?? (backTo ? () => navigate(backTo) : fromSetup ? backToDashboard : flow?.goBack);
    const back = fromSetup || backInPage ? own : own ? backOr(own) : undefined;
    top = <AppBar {...bar} onBack={back} />;
  } else if (header) {
    top = header;
  }

  return (
    <div className={['hc-mobile-shell', `hc-mobile-shell--${background}`, setupTitle.className, className].filter(Boolean).join(' ')} style={setupTitle.style}>
      <StatusBar />
      {top}
      <main className={`hc-mobile-shell__body hc-mobile-shell__body--${padding}`} {...setupEdits.handlers}>
        {/* Review change: setup screens opened from the C08 checklist start with the step tracker (SetupFlow.tsx) */}
        <SetupTracker variant="mobile" />
        {children}
      </main>
      {/* Review change: Ask Agent, a floating icon at the bottom right of every signed-in page, just above the tab bar or
          bottom buttons (AskAgent.tsx): this page's own chat */}
      {askAgent && <AskAgentFab />}
      {aboveBottom}
      {/* …and end with Cancel / Save in place of the screen's own bottom actions or tab bar */}
      {fromSetup ? <SetupActions variant="mobile" edited={setupEdits.edited} /> : bottom}
      {!fromSetup && !bottom && tab && (
        <TabBar role={r} active={tab} paths={menuPaths} disabled={disabledNavFor(r, agentPaused)} disabledTitle={agentPaused ? AGENT_PAUSED : NOT_BUILT} />
      )}
      {/* Review change: Ask Agent's chat, a sheet over the frame (opened from the floating icon) */}
      {askAgent && <AskAgent mobile />}
      {/* Review change: a conversation opened from this page, a sheet over the frame (messages/ConvoDock.tsx) */}
      {!fromSetup && <ConvoDock mobile />}
      {picking && <HomePicker variant="sheet" onClose={() => setPicking(false)} />}
      {/* Review change: an invite from another home's owner (prototype shortcuts → Receive an invite) */}
      <ReceivedInvite />
    </div>
  );
}
