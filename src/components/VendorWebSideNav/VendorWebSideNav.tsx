import type { ReactNode } from 'react';
import { SideNavFooterItem, SideNavShell } from '../WebSideNav/WebSideNav';
import { vendorNavItems, type VendorNavKey } from '../VendorTabBar/VendorTabBar';
import './VendorWebSideNav.css';

export type VendorWebSideNavProps = {
  /** Key of the highlighted item: today | requests | jobs | earnings | account */
  active?: VendorNavKey;
  /** Override the `to` route per item key (defaults /vendor/<key>) */
  paths?: Partial<Record<VendorNavKey, string>>;
  /** Greyed-out items that can't be clicked (flows not built yet); `disabledTitle` is their tooltip */
  disabled?: VendorNavKey[];
  disabledTitle?: string;
  /** Business switcher. Defaults "Business" / "Copperwick Pipe Co." */
  switcherLabel?: string;
  switcherValue?: string;
  onSwitcherClick?: () => void;
  /** Review change: hide the business switcher card (the app shows its account switcher in `lead` instead) */
  hideSwitcher?: boolean;
  /** Row(s) above the first item */
  lead?: ReactNode;
  /** Help row pinned at the bottom. Default route "/vendor/help" */
  helpTo?: string;
  onHelp?: () => void;
  /** Highlight the Help row (you're on Help); leave `active` unset then */
  helpActive?: boolean;
  /** Review change: something in place of the Help row (the app's Help menu button) */
  help?: ReactNode;
  logoTo?: string;
  className?: string;
  /** Review change: folded to its icons, with the panel button (beside a section menu: Jobs, Earnings, Account) */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  toggleShortcut?: string;
};

/** HC/Vendor Web Side Nav (Figma 76:510) — Active Today/Requests/Jobs/Earnings/Account, plus Help. */
export function VendorWebSideNav({
  switcherLabel = 'Business',
  switcherValue = 'Copperwick Pipe Co.',
  helpTo = '/vendor/help',
  onHelp,
  helpActive = false,
  help,
  ...props
}: VendorWebSideNavProps) {
  return (
    <SideNavShell
      items={vendorNavItems}
      aria-label="Vendor"
      switcherLabel={switcherLabel}
      switcherValue={switcherValue}
      footer={help ?? <SideNavFooterItem label="Help" icon="help" to={helpTo} onClick={onHelp} active={helpActive} />}
      {...props}
    />
  );
}
