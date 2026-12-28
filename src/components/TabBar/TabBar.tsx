import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../Icon/Icon';
import './TabBar.css';

/** One navigation destination, shared by the mobile tab bars and the web side navs. */
export type NavItem<K extends string = string> = {
  key: K;
  label: string;
  icon: IconName;
  to: string;
  /** Review change: in the web side nav (and its phone-width menu) only, not the phone's tab bar, which has room for six */
  webOnly?: boolean;
  /** Review change: a separator line after this item in the web side nav */
  dividerAfter?: boolean;
  /** Review change: a small all-caps label above this item in the web side nav, starting a section (e.g. MENU) */
  section?: string;
};

export type AppRole = 'homeowner' | 'landlord' | 'tenant';

/** Review change: + house, the Home page (the home's record: property, rooms, appliances, documents, agent settings) */
export type HomeownerNavKey = 'home' | 'messages' | 'calendar' | 'house' | 'appliances' | 'plan' | 'budget' | 'documents' | 'suggestions' | 'people' | 'help' | 'agent' | 'jobs' | 'account' | ProNetworkKey;

/** Review change: the Your Pro Network section of the web side menu (homeowner, landlord, and a tenant whose landlord allows it) */
export type ProNetworkKey = 'findPro' | 'pros' | 'quotes';

/** Review change: no Home or Plan for the landlord (Portfolio is their home base); they were disabled items. Review
 * change: Managers (property managers and permissions) added after Jobs */
export type LandlordNavKey = 'portfolio' | 'messages' | 'jobs' | 'managers' | 'account' | ProNetworkKey;
export type TenantNavKey = 'home' | 'agent' | 'messages' | 'jobs' | 'account' | ProNetworkKey;

/**
 * Review change: Your Pro Network (web side menu only): Find a Pro (search pros by any of their details; Recommend a Pro
 * is a button there), My Pros (every pro you've starred, hired, reviewed or complained about, with a tab for each) and
 * Quotes. Each role's paths are in shells/navPaths.ts.
 */
export const proNetworkItems: NavItem<ProNetworkKey>[] = [
  { key: 'findPro', label: 'Find a Pro', icon: 'service', to: '/find-a-pro', webOnly: true, section: 'Your Pro Network' },
  { key: 'pros', label: 'My Pros', icon: 'star', to: '/my-pros', webOnly: true },
  { key: 'quotes', label: 'Quotes', icon: 'quote', to: '/quotes', webOnly: true },
];

export type RoleNavKey = {
  homeowner: HomeownerNavKey;
  landlord: LandlordNavKey;
  tenant: TenantNavKey;
};

/**
 * Locked app navigation per role (Figma HC/Tab Bar 5:188 description, Nov 9 role variants).
 * Landlord has no Agent tab: the agent is reached via HC/Agent FAB.
 */
export const roleNavItems: { [R in AppRole]: NavItem<RoleNavKey[R]>[] } = {
  homeowner: [
    // Review change: Plan sits above Jobs again (Plan was under Jobs; second before that), in the tab bar and the web side nav
    // Review change: the web menu's sections: MENU, OVERVIEW and GENERAL
    { key: 'home', label: 'Dashboard', icon: 'home', to: '/home', section: 'Menu' },
    // Review change: Agent has its own icon (a sparkle); chat is Messages' icon now
    { key: 'agent', label: 'Agent', icon: 'agent', to: '/agent' },
    // Review change: Messages (after Agent) and Find a Pro (above Property), web menu only, then a separator
    { key: 'messages', label: 'Messages', icon: 'chat', to: '/messages', webOnly: true },
    // Review change: Calendar after Messages (web menu only): every task, project, follow-up and reminder on its day
    { key: 'calendar', label: 'Calendar', icon: 'schedule', to: '/calendar', webOnly: true },
    // Review change: Find a Pro moved to the Your Pro Network section (proNetworkItems), after People
    // Review change: Home (the home's record, C95) under Agent
    // Review change: Property (was Home): the homeowner's properties, then each one's page
    // Review change: the section reads Properties (was Overview); with two or more its first item reads List (WebShell)
    { key: 'house', label: 'Property', icon: 'house', to: '/house', section: 'Properties' },
    // Review change: Appliances and Documents (web menu only): they open My Home's Appliances and Documents tabs
    { key: 'appliances', label: 'Appliances', icon: 'devices', to: '/appliances', webOnly: true },
    { key: 'plan', label: 'Tasks', icon: 'checkbox-checked', to: '/plan' },
    { key: 'jobs', label: 'Projects', icon: 'tasks', to: '/jobs' },
    // Review change: Records is gone from the menu (split up, screens/homeowner/_home-records.tsx); the separator is after Documents
    // Review change: Budget (Coming Replacements and Savings, for every property) before Documents
    { key: 'budget', label: 'Budget', icon: 'dollar-sign', to: '/budget', webOnly: true },
    { key: 'documents', label: 'Documents', icon: 'document', to: '/documents', webOnly: true },
    // Review change: Suggestions (web menu only, two or more properties): the agent's suggestions for every property (C95 ?all=suggestions)
    { key: 'suggestions', label: 'Suggestions', icon: 'agent', to: '/suggestions', webOnly: true },
    // Review change: People (web menu only, two or more properties): everyone across the properties (C95 ?all=people)
    { key: 'people', label: 'People', icon: 'users', to: '/people', webOnly: true },
    ...proNetworkItems,
    // Review change: Settings (split out of Account) and Help above Account, web menu only, after a separator
    // Review change: no Settings item: Account holds the settings too (C34)
    { key: 'help', label: 'Help', icon: 'help', to: '/help', webOnly: true, section: 'General' },
    { key: 'account', label: 'Account', icon: 'account', to: '/account' },
  ],
  landlord: [
    { key: 'portfolio', label: 'Portfolio', icon: 'dashboard', to: '/landlord/portfolio' },
    // Review change: a landlord's messages with their tenants and pros; a tenant's with their landlord (and pros). On the
    // phone's tab bar too, since neither has another way to it there
    { key: 'messages', label: 'Messages', icon: 'chat', to: '/landlord/messages' },
    { key: 'jobs', label: 'Projects', icon: 'tasks', to: '/landlord/jobs' },
    { key: 'managers', label: 'Managers', icon: 'users', to: '/landlord/managers' },
    ...proNetworkItems,
    { key: 'account', label: 'Account', icon: 'account', to: '/landlord/account' },
  ],
  tenant: [
    { key: 'home', label: 'Dashboard', icon: 'home', to: '/tenant/home' },
    { key: 'agent', label: 'Agent', icon: 'agent', to: '/tenant/agent' },
    { key: 'messages', label: 'Messages', icon: 'chat', to: '/tenant/messages' },
    { key: 'jobs', label: 'Projects', icon: 'tasks', to: '/tenant/jobs' },
    // Review change: only when the landlord lets the tenant work with pros (WebShell drops them otherwise)
    ...proNetworkItems,
    { key: 'account', label: 'Account', icon: 'account', to: '/tenant/account' },
  ],
};

/**
 * Review change: the homeowner's web menu when they have one property: Property moves up into Menu, just above Find a
 * Pro, and there's no Overview section (its Appliances, Plan, Projects and Documents are that property's own tabs). With
 * two or more properties the menu is roleNavItems.homeowner. The phone's tab bar is the same either way.
 */
export const homeownerSinglePropertyMenu: NavItem<HomeownerNavKey>[] = (() => {
  const get = (k: HomeownerNavKey) => roleNavItems.homeowner.find((i) => i.key === k)!;
  return [get('home'), get('agent'), get('messages'), get('calendar'), { ...get('house'), section: undefined }, ...proNetworkItems, get('help'), get('account')];
})();

/** Applies a `paths` override ({ key: '/route' }) to a nav config. */
export function withPaths<K extends string>(items: NavItem<K>[], paths?: Partial<Record<K, string>>): NavItem<K>[] {
  if (!paths) return items;
  return items.map((item) => ({ ...item, to: paths[item.key] ?? item.to }));
}

type TabBarBaseProps<K extends string> = {
  /** Key of the highlighted tab */
  active?: K;
  /** Override the `to` route per tab key */
  paths?: Partial<Record<K, string>>;
  /** Tabs shown greyed out and not clickable (e.g. a destination that isn't built yet) */
  disabled?: K[];
  /** Tooltip on disabled tabs. Default "Not available yet" */
  disabledTitle?: string;
  /** iOS home indicator strip (34pt). Default true. */
  showHomeIndicator?: boolean;
  className?: string;
  'aria-label'?: string;
};

export type TabBarProps<R extends AppRole = AppRole> = TabBarBaseProps<RoleNavKey[R]> & {
  /** Homeowner (5 tabs), Landlord (Portfolio first, no Agent), Tenant (4 tabs) */
  role?: R;
};

/** Renders any item list as a bottom tab bar. Used by TabBar and VendorTabBar. */
export function TabBarList<K extends string>({
  items,
  active,
  paths,
  disabled,
  disabledTitle = 'Not available yet',
  showHomeIndicator = true,
  className,
  'aria-label': ariaLabel = 'Main',
}: TabBarBaseProps<K> & { items: NavItem<K>[] }) {
  return (
    <nav className={['hc-tab-bar', className].filter(Boolean).join(' ')} aria-label={ariaLabel}>
      <ul className="hc-tab-bar__tabs">
        {withPaths(items, paths).map((item) => {
          const isActive = item.key === active;
          const content = (
            <>
              <Icon name={item.icon} size={24} />
              <span className="hc-tab-bar__label">{item.label}</span>
            </>
          );
          return (
            <li key={item.key} className="hc-tab-bar__cell">
              {disabled?.includes(item.key) ? (
                <span className="hc-tab-bar__tab hc-tab-bar__tab--disabled" aria-disabled="true" title={disabledTitle}>
                  {content}
                </span>
              ) : (
                <Link
                  to={item.to}
                  className={['hc-tab-bar__tab', isActive && 'hc-tab-bar__tab--active'].filter(Boolean).join(' ')}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {showHomeIndicator && (
        <div className="hc-tab-bar__home-indicator" aria-hidden>
          <span />
        </div>
      )}
    </nav>
  );
}

/** HC/Tab Bar (Figma 5:188) — Role Homeowner/Landlord/Tenant × Active. Mobile bottom navigation. */
export function TabBar<R extends AppRole = 'homeowner'>({ role, ...props }: TabBarProps<R>) {
  const items = (roleNavItems[(role ?? 'homeowner') as AppRole] as NavItem<RoleNavKey[R]>[]).filter((i) => !i.webOnly);
  return <TabBarList items={items} {...props} />;
}
