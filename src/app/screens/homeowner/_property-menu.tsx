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
import { useSuggestionsWaiting } from './_task-suggestions';
import { useTasks } from './_tasks';
import { useDocEditsChanged } from './_doc-edits';
import { useProjectCount } from './_tenant-jobs-list';
import { useQuoteRows } from './_quotes';

export type PropertyMenuKey = 'property' | 'rooms' | 'appliances' | 'plan' | 'jobs' | 'budget' | 'documents' | 'suggestions' | 'people' | 'settings' | 'messages' | 'calendar' | 'quotes';

/**
 * Review change: a property's section menu (shells/SectionNav, beside the main menu on the web): its pages, which were the
 * tabs at the top of its page, with their counts; then its tools, which were the icons by its title (Suggestions,
 * Messages, Calendar, People and Access, Settings); Report Emergency pinned at the bottom. On the property's page
 * (C95) and the pages opened from it (a task, its Messages and Calendar). Review change: Suggestions, People and Property
 * Settings are pages of the property (were pop-ups). Returns the menu (and `panel`, now always empty, kept for the pages
 * that render it).
 */
export function usePropertyMenu({ active }: { active?: PropertyMenuKey }) {
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const { home, homes, recordsHomeId, inactive } = useCurrentHome();
  useItemsChanged();
  // Review change: the Documents count follows changes and deletions (_doc-edits.ts)
  useDocEditsChanged();
  usePeopleChanged();
  useRentalsChanged();
  const hasRecords = home.id === recordsHomeId;
  const off = inactive[home.id];
  const planCount = useTasks().tasks.filter((t) => !t.off).length;
  const projectCount = useProjectCount();
  const quoteCount = useQuoteRows().filter((r) => r.open).length;
  const waiting = useSuggestionsWaiting();
  const newMessages = useUnseen('messages', fresh);
  const peopleCount = getPeople(fresh, home.id).length + tenantsOf(fresh, home.id).length;
  const forHome = (p: string) => `${p}${p.includes('?') ? '&' : '?'}home=${home.id}`;
  // Review change: with one property, its Messages and Calendar are the top row's (no property's own in this menu)
  const onlyHome = useCurrentHome().homes.length <= 1;
  const page = (key: PropertyMenuKey, label: string, icon: SectionNavItem['icon'], count?: number): SectionNavItem => ({
    key,
    label,
    icon,
    to: homeTab(key as Parameters<typeof homeTab>[0]),
    count,
    active: active === key,
  });
  // Review change: with several properties, the property's Messages and Calendar come first, then a line, then its
  // pages (Suggestions, People and Property Settings after Documents; no Tools heading). With one, those two are the
  // main menu's, so only the pages.
  const talk: SectionNavItem[] = onlyHome
    ? []
    : [
        { key: 'messages', label: 'Messages', icon: 'chat', to: forHome(homeownerPaths.messages), active: active === 'messages', alert: hasRecords && newMessages && active !== 'messages' },
        { key: 'calendar', label: 'Calendar', icon: 'schedule', to: forHome(homeownerPaths.calendar), active: active === 'calendar' },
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
      ...(talk.length ? [{ items: talk }] : []),
      {
        rule: talk.length > 0,
        items: [
          page('property', 'Details', 'information'),
          page('rooms', 'Rooms', 'home', hasRecords ? loadRooms(fresh).length : undefined),
          page('appliances', 'Appliances', 'devices', hasRecords ? homeItemsFor(fresh).length : undefined),
          page('plan', 'Tasks', 'checkbox-checked', hasRecords && !off ? planCount : undefined),
          // Review change: the property's own quotes, after Tasks and above Projects (they become projects)
          { ...page('quotes', 'Quotes', 'quote', hasRecords ? quoteCount || undefined : undefined), to: homeTab('jobs', '&view=quotes') },
          page('jobs', 'Projects', 'tasks', (hasRecords ? projectCount : 0) + rentalProjectCount(fresh, home.id) || undefined),
          page('budget', 'Budget', 'dollar-sign'),
          page('documents', 'Documents', 'document', hasRecords ? homeDocCount(fresh) : undefined),
          ...(hasRecords && !off ? [{ ...page('suggestions', 'Suggestions', 'agent', waiting), countLabel: `${waiting} waiting` }] : []),
          { ...page('people', 'People', 'users', peopleCount), countLabel: `${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}` },
          page('settings', 'Property Settings', 'settings'),
        ],
      },
    ],
    footer: off ? undefined : [{ key: 'emergency', label: 'Report Emergency', icon: 'warning', tone: 'danger', onClick: () => navigate(screenPath('C22', 'homeowner')) }],
  };
  const panel = null;
  return { menu, panel };
}
