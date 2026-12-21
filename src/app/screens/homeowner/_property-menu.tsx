import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SectionNavConfig, SectionNavItem } from '../../../components/SectionNav/SectionNav';
import { useCurrentHome } from '../../prototype/HomeContext';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { getPeople, usePeopleChanged } from '../../prototype/propertyPeople';
import { rentalProjectCount, tenantsOf, useRentalsChanged } from '../../prototype/rentals';
import { homeownerPaths } from '../../shells/navPaths';
import { useUnseen } from '../../shells/navNews';
import { homeDocCount } from './C24-document-vault';
import { homeTab, propertiesPath } from './_home-links';
import { PropertySwitcher } from './_property-switcher';
import { homeItemsFor, useItemsChanged } from './_items';
import { loadRooms } from './_rooms';
import { SuggestionsPanel, useSuggestionsWaiting } from './_task-suggestions';
import { useTasks } from './_tasks';
import { useProjectCount } from './_tenant-jobs-list';

export type PropertyMenuKey = 'property' | 'rooms' | 'appliances' | 'plan' | 'jobs' | 'budget' | 'documents' | 'messages' | 'calendar';

/**
 * Review change: a property's section menu (shells/SectionNav, beside the main menu on the web): its pages, which were the
 * tabs at the top of its page, with their counts; then its tools, which were the icons by its title (Suggestions,
 * Messages, Calendar, People and Access, Settings); Report Emergency pinned at the bottom. On the property's page
 * (C95) and the pages opened from it (a task, its Messages and Calendar). `onPeople` / `onSettings`: open those
 * pop-ups in place (C95); elsewhere they open the property's page with them open. Returns the menu and the Suggestions
 * panel (render it on the page).
 */
export function usePropertyMenu({ active, onPeople, onSettings }: { active?: PropertyMenuKey; onPeople?: () => void; onSettings?: () => void }) {
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const { home, homes, recordsHomeId, inactive } = useCurrentHome();
  useItemsChanged();
  usePeopleChanged();
  useRentalsChanged();
  const hasRecords = home.id === recordsHomeId;
  const off = inactive[home.id];
  const planCount = useTasks().tasks.filter((t) => !t.off).length;
  const projectCount = useProjectCount();
  const waiting = useSuggestionsWaiting();
  const newMessages = useUnseen('messages', fresh);
  const [suggestAt, setSuggestAt] = useState<DOMRect | null>(null);
  const peopleCount = getPeople(fresh, home.id).length + tenantsOf(fresh, home.id).length;
  const forHome = (p: string) => `${p}${p.includes('?') ? '&' : '?'}home=${home.id}`;
  const page = (key: PropertyMenuKey, label: string, icon: SectionNavItem['icon'], count?: number): SectionNavItem => ({
    key,
    label,
    icon,
    to: homeTab(key as Parameters<typeof homeTab>[0]),
    count,
    active: active === key,
  });
  const tools: SectionNavItem[] = [
    ...(hasRecords && !off
      ? [
          {
            key: 'suggestions',
            label: 'Suggestions',
            icon: 'agent' as const,
            count: waiting,
            countLabel: `${waiting} waiting`,
            expanded: !!suggestAt,
            data: { 'data-suggest-trigger': '' },
            onClick: (row: HTMLElement) => setSuggestAt((r) => (r ? null : row.getBoundingClientRect())),
          },
        ]
      : []),
    { key: 'messages', label: 'Messages', icon: 'chat', to: forHome(homeownerPaths.messages), active: active === 'messages', alert: hasRecords && newMessages && active !== 'messages' },
    { key: 'calendar', label: 'Calendar', icon: 'schedule', to: forHome(homeownerPaths.calendar), active: active === 'calendar' },
    {
      key: 'people',
      label: 'People',
      icon: 'users',
      count: peopleCount,
      countLabel: `${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}`,
      ...(onPeople ? { onClick: () => onPeople() } : { to: homeTab('people') }),
    },
    { key: 'settings', label: 'Property Settings', icon: 'settings', ...(onSettings ? { onClick: () => onSettings() } : { to: homeTab('settings') }) },
  ];
  const menu: SectionNavConfig = {
    label: 'Property menu',
    title: home.address,
    subtitle: `${home.city} ${home.zip ?? ''}`.trim(),
    // Review change: the head is a pull-down (like the account switcher) to switch property or add one; the property is
    // named the same way there and in its list (_property-switcher.tsx PropertyLabel: status, address, nickname, city,
    // Property Type and role)
    head: <PropertySwitcher />,
    icon: 'house',
    back: homes.length > 1 ? { label: 'All Properties', to: propertiesPath() } : undefined,
    groups: [
      {
        items: [
          page('property', 'Details', 'information'),
          page('rooms', 'Rooms', 'home', hasRecords ? loadRooms(fresh).length : undefined),
          page('appliances', 'Appliances', 'devices', hasRecords ? homeItemsFor(fresh).length : undefined),
          page('plan', 'Tasks', 'checkbox-checked', hasRecords && !off ? planCount : undefined),
          page('jobs', 'Projects', 'tasks', (hasRecords ? projectCount : 0) + rentalProjectCount(fresh, home.id) || undefined),
          page('budget', 'Budget', 'dollar-sign'),
          page('documents', 'Documents', 'document', hasRecords ? homeDocCount(fresh) : undefined),
        ],
      },
      { heading: 'Tools', items: tools },
    ],
    footer: off ? undefined : [{ key: 'emergency', label: 'Report Emergency', icon: 'warning', tone: 'danger', onClick: () => navigate(screenPath('C22', 'homeowner')) }],
  };
  const panel = suggestAt && <SuggestionsPanel project="?from=plan&prop=plan" anchor={suggestAt} onClose={() => setSuggestAt(null)} />;
  return { menu, panel };
}
