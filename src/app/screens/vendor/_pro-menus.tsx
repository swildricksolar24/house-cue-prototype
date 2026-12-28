import type { IconName } from '../../../components/Icon/Icon';
import type { SectionNavConfig } from '../../../components/SectionNav/SectionNav';
import type { VendorNavKey } from '../../../components/VendorTabBar/VendorTabBar';
import { useSearchParams } from 'react-router-dom';
import { useFlow } from '../../prototype/flow';
import { useProLink } from './_pro-standing';

/**
 * Review change: the pro app's section menus (shells/SectionNav, beside the main menu on the web; ProAppWebPage): Jobs,
 * Earnings and Account each list their pages, which were links and cards on the section's first page. A page that isn't
 * in the menu highlights the one it sits under (a job's pages under All Jobs, a payout setup under Payouts…).
 */
/** `view`: a page of its screen's (V11 ?view=templates), told apart from the screen's main page by the address */
type Entry = { code: string; view?: string; label: string; icon: IconName; query?: string; also?: string[] };
type Menu = { title: string; subtitle: string; icon: IconName; groups: { heading?: string; items: Entry[] }[] };

const MENUS: Partial<Record<VendorNavKey, Menu>> = {
  jobs: {
    title: 'Jobs',
    subtitle: 'Booked work and what follows it',
    icon: 'tasks',
    groups: [
      {
        items: [
          { code: 'V11', label: 'All Jobs', icon: 'tasks', also: ['V12', 'V13', 'V33', 'V14', 'V34', 'V57', 'V32', 'V47'] },
          { code: 'V15', label: 'Messages', icon: 'chat' },
          { code: 'V11', view: 'templates', label: 'Job Templates', icon: 'checklist' },
        ],
      },
      {
        heading: 'After the job',
        items: [
          { code: 'V20', label: 'Warranty Callbacks', icon: 'shield' },
          { code: 'V21', label: 'Disputes', icon: 'warning', also: ['V49'] },
          { code: 'V52', label: 'Report a Homeowner', icon: 'error' },
        ],
      },
    ],
  },
  earnings: {
    title: 'Earnings',
    subtitle: 'Money in, money held and what you owe',
    icon: 'dollar-sign',
    groups: [
      {
        items: [
          { code: 'V16', label: 'Earnings', icon: 'dollar-sign' },
          { code: 'V17', label: 'Payouts', icon: 'credit-card', also: ['V48'] },
          { code: 'V18', label: 'Tax Documents', icon: 'document' },
        ],
      },
      {
        heading: 'Balances',
        items: [
          { code: 'V35', label: 'Amount Owed', icon: 'caution' },
          { code: 'V50', label: 'Chargebacks', icon: 'error' },
          { code: 'V66', label: 'Fee Credits', icon: 'star' },
        ],
      },
    ],
  },
  account: {
    title: 'Account',
    subtitle: 'Your business on HouseCue',
    icon: 'account',
    groups: [
      {
        heading: 'Account',
        items: [
          { code: 'V24', label: 'Settings', icon: 'settings', also: ['V56'] },
          { code: 'V22', label: 'Profile', icon: 'account', also: ['V29'] },
          { code: 'V23', label: 'Notifications', icon: 'notification', query: 'via=settings' },
          { code: 'V40', label: 'Calendar Sync', icon: 'calendar' },
        ],
      },
      {
        heading: 'Standing',
        items: [
          { code: 'V38', label: 'Account Status', icon: 'success', also: ['V39'] },
          { code: 'V37', label: 'Compliance', icon: 'shield' },
          { code: 'V07', label: 'Go-Live Checklist', icon: 'checklist', also: ['V02', 'V03', 'V04', 'V05', 'V06', 'V53', 'V46'] },
        ],
      },
      {
        heading: 'Business',
        items: [
          { code: 'V54', label: 'Subscription', icon: 'orders', also: ['V55'] },
          { code: 'V42', label: 'Service Plans', icon: 'tasks', also: ['V43'] },
          { code: 'V41', label: 'Service Metros', icon: 'location' },
          { code: 'V25', label: 'Crew', icon: 'users' },
          { code: 'V44', label: 'Neighborhood Deals', icon: 'home', also: ['V45'] },
        ],
      },
      {
        heading: 'Reputation',
        items: [
          { code: 'V36', label: 'Score and Tier', icon: 'star' },
          { code: 'V19', label: 'Reviews', icon: 'review' },
          { code: 'V62', label: 'Contributions', icon: 'data' },
          { code: 'V67', label: 'Phoenix Beta', icon: 'sparkle', also: ['V63', 'V64', 'V65'] },
        ],
      },
    ],
  },
};

export function useProSectionMenu(active: VendorNavKey | 'help' | undefined): SectionNavConfig | null {
  const code = useFlow().step.code;
  const link = useProLink();
  const view = useSearchParams()[0].get('view');
  const menu = active && active !== 'help' ? MENUS[active] : undefined;
  if (!menu) return null;
  return {
    label: `${menu.title} menu`,
    title: menu.title,
    subtitle: menu.subtitle,
    icon: menu.icon,
    groups: menu.groups.map((g) => ({
      heading: g.heading,
      items: g.items.map((e) => ({ key: e.view ?? e.code, label: e.label, icon: e.icon, to: link(e.code, e.view ? `view=${e.view}` : e.query), active: (e.code === code && (code !== 'V11' || (e.view ?? null) === view)) || !!e.also?.includes(code) })),
    })),
  };
}
