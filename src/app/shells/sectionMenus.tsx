import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useOptionalFlow } from '../prototype/flow';
import { usePropertyMenu, type PropertyMenuKey } from '../screens/homeowner/_property-menu';
import type { IconName } from '../../components/Icon/Icon';
import type { SectionNavConfig } from '../../components/SectionNav/SectionNav';
import type { AppRole } from '../../components/TabBar/TabBar';
import { screenPath } from '../prototype/journeys';
import { useNewUser } from '../prototype/newUser';
import { quotesPath, useQuotesToReview } from '../screens/homeowner/_quotes';
import { homeownerPaths, rolePaths } from './navPaths';
import { useUnseen } from './navNews';

/**
 * Review change: the section menus the shell adds by itself (shells/sectionLayout.tsx): Find a Pro (on Find a Pro and on
 * the pages its menu opens, ?from=find-pro) and Settings (the Account page and pages under it). A property's page
 * passes its own (screens/homeowner/_property-menu.tsx); review change: every other page under Property (a room, New
 * project from a property, a record page…) gets the property's menu here too, so going deeper keeps it. `panel`: the
 * Suggestions panel its Suggestions row opens (the shell renders it).
 */
export function useAutoSectionMenu(role: AppRole, activeNav: string | undefined): { menu: SectionNavConfig | null; panel: ReactNode } {
  const findPro = useFindProMenu(role === 'homeowner' && activeNav === 'findPro');
  const settings = useSettingsMenu(role, activeNav === 'account');
  const code = useOptionalFlow()?.step.code;
  const { search } = useLocation();
  const property = usePropertyMenu({ active: propertyKeyFor(code, new URLSearchParams(search)) });
  if (role === 'homeowner' && activeNav === 'house') return { menu: property.menu, panel: property.panel };
  return { menu: findPro ?? settings, panel: null };
}

/** Which row of the property's menu a page under Property sits under */
function propertyKeyFor(code: string | undefined, params: URLSearchParams): PropertyMenuKey {
  if (code === 'C64' || (code === 'C23' && params.get('from') === 'room')) return 'rooms';
  if (code === 'C12' || (code === 'C13' && params.get('prop') === 'plan')) return 'plan';
  if (code === 'C13' || code === 'C18' || code === 'C40') return 'jobs';
  if (code === 'C71' || code === 'C27') return 'budget';
  if (code === 'C24' || code === 'C72') return 'documents';
  if (code === 'C05' || code === 'C23') return 'appliances';
  return 'property';
}

/* ---------------- Find a Pro ---------------- */

export type FindProView = 'browse' | 'favorites' | 'hired';

function useFindProMenu(on: boolean): SectionNavConfig | null {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const fresh = useNewUser() === 'homeowner';
  const quotes = useQuotesToReview();
  const newMessages = useUnseen('messages', fresh);
  if (!on) return null;
  const c56 = screenPath('C56', 'homeowner');
  const onC56 = pathname === c56;
  const view = params.get('view');
  const from = params.get('from') === 'find-pro';
  const onQuotes = from && pathname === screenPath('C40', 'homeowner');
  const onMessages = from && pathname === homeownerPaths.messages.split('?')[0];
  return {
    label: 'Find a Pro menu',
    title: 'Find a Pro',
    subtitle: 'Pros, quotes and messages',
    icon: 'service',
    groups: [
      {
        items: [
          { key: 'browse', label: 'Browse Pros', icon: 'search', to: c56, active: onC56 && !view },
          { key: 'favorites', label: 'Favorites', icon: 'star', to: `${c56}?view=favorites`, active: onC56 && view === 'favorites' },
          { key: 'hired', label: 'Pros You’ve Hired', icon: 'success', to: `${c56}?view=hired`, active: onC56 && view === 'hired' },
        ],
      },
      {
        heading: 'Talk and compare',
        items: [
          { key: 'quotes', label: 'Quotes', icon: 'orders', to: `${quotesPath()}&from=find-pro`, active: onQuotes, count: quotes, countLabel: `${quotes} to review` },
          { key: 'messages', label: 'Messages', icon: 'chat', to: `${homeownerPaths.messages}?from=find-pro`, active: onMessages, alert: newMessages && !onMessages },
        ],
      },
    ],
  };
}

/* ---------------- Settings ---------------- */

export type SettingsSection = { id: string; label: string; icon: IconName; group?: string };

/** Each role's Settings sections, in the Account page's order (C34 shows one at a time beside this menu, ?section=) */
export function settingsSections(role: AppRole): SettingsSection[] {
  if (role === 'tenant')
    return [
      { id: 'profile', label: 'Profile', icon: 'account' },
      { id: 'rental', label: 'Your Rental', icon: 'house' },
      { id: 'privacy', label: 'Privacy', icon: 'shield' },
      { id: 'sign-in', label: 'Sign-in', icon: 'lock' },
      { id: 'data', label: 'Your Account', icon: 'data' },
    ];
  if (role === 'landlord')
    return [
      { id: 'profile', label: 'Profile', icon: 'account' },
      { id: 'sign-in', label: 'Sign-in', icon: 'lock' },
      { id: 'connected', label: 'Connected Accounts', icon: 'link' },
      { id: 'billing', label: 'Billing', icon: 'credit-card' },
      { id: 'privacy', label: 'Privacy', icon: 'shield' },
      { id: 'data', label: 'Your Data', icon: 'data' },
    ];
  return [
    { id: 'profile', label: 'Profile', icon: 'account', group: 'You' },
    { id: 'sign-in', label: 'Sign-in', icon: 'lock', group: 'You' },
    { id: 'connected', label: 'Connected Accounts', icon: 'link', group: 'You' },
    { id: 'appearance', label: 'Appearance', icon: 'light-mode', group: 'You' },
    { id: 'privacy', label: 'Privacy', icon: 'shield', group: 'You' },
    { id: 'data', label: 'Your Data', icon: 'data', group: 'You' },
    { id: 'billing', label: 'Billing', icon: 'credit-card', group: 'This account' },
    { id: 'home', label: 'Your Home', icon: 'house', group: 'This account' },
    { id: 'suggestions', label: 'Suggestions', icon: 'sparkle', group: 'This account' },
  ];
}

function useSettingsMenu(role: AppRole, on: boolean): SectionNavConfig | null {
  const { pathname, search } = useLocation();
  if (!on) return null;
  const params = new URLSearchParams(search);
  const base = (rolePaths[role] as Record<string, string>).account;
  const onPage = pathname === base.split('?')[0];
  const activity = onPage && params.get('tab') === 'activity';
  const current = onPage && !activity ? (params.get('section') ?? 'profile') : null;
  const sections = settingsSections(role);
  const groups = [...new Set(sections.map((s) => s.group))];
  return {
    label: 'Settings menu',
    title: 'Settings',
    subtitle: role === 'homeowner' ? 'You and this account' : undefined,
    icon: 'settings',
    groups: [
      ...groups.map((g) => ({
        heading: g,
        items: sections.filter((s) => s.group === g).map((s) => ({ key: s.id, label: s.label, icon: s.icon, to: `${base}?section=${s.id}`, active: current === s.id })),
      })),
      { heading: 'History', items: [{ key: 'activity', label: 'Activity Log', icon: 'clock' as IconName, to: `${base}?tab=activity`, active: activity }] },
    ],
  };
}
