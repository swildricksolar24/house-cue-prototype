import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { setExplainerMode, useExplainerMode } from '../prototype/explainer';
import { useNewUser } from '../prototype/newUser';
import { usePrototype } from '../prototype/PrototypeContext';
import { useAccountSettingsPath } from './AccountSwitcher';
import { HelpMenuButton } from './HelpMenu';
import { useUnseen, type NewsKey } from './navNews';

/** One icon button of the side menu's top or bottom row; its name shows in the menu's tooltip */
function ToolButton({
  label,
  icon,
  on = false,
  dot = false,
  pressed,
  disabled = false,
  note,
  onClick,
}: {
  label: string;
  icon: IconName;
  /** The page you're on */
  on?: boolean;
  /** Something new there (a red dot) */
  dot?: boolean;
  /** A switch (Explainer, Dark): on or off */
  pressed?: boolean;
  disabled?: boolean;
  /** Under the name in the tooltip */
  note?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={['hc-side-nav__toggle hc-help-trigger', (on || pressed) && 'is-active'].filter(Boolean).join(' ')}
      onClick={onClick}
      disabled={disabled}
      aria-label={dot ? `${label}, something new` : label}
      aria-current={on ? 'page' : undefined}
      aria-pressed={pressed}
      data-tip={label}
      data-tip-note={note}
    >
      <Icon name={icon} size={20} />
      {dot && <span className="hc-help-trigger__dot" aria-hidden />}
    </button>
  );
}

export type TopTool = { key: string; label: string; icon: IconName; to: string; on: boolean; news?: NewsKey; disabled?: boolean; note?: string };

/**
 * Review change: the side menu's top row, above the HouseCue logo, in the same icon style as the bottom row: Dashboard,
 * Agent, Messages, Calendar and Search (they were the first menu items, bottom icons and a search bar). A line under it
 * starts the menu. Folded to icons, they stack under the account, with the line after Search. The role decides which it has
 * (WebShell): a landlord's Dashboard is Portfolio, a tenant has no Messages or Calendar yet. Messages and Calendar show
 * a red dot when there's something new (navNews.ts). No collapse button here: that stays at the bottom.
 */
export function SideNavTop({ tools, after }: { tools: TopTool[]; /** After the icons (the Search button) */ after?: ReactNode }) {
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const unseen = { messages: useUnseen('messages', fresh), calendar: useUnseen('calendar', fresh) };
  return (
    <div className="hc-side-nav__head-row" role="group" aria-label="Main pages">
      {tools.map((t) => (
        <ToolButton
          key={t.key}
          label={t.label}
          icon={t.icon}
          on={t.on}
          dot={!!t.news && unseen[t.news] && !t.on}
          disabled={t.disabled}
          note={t.note}
          onClick={() => navigate(t.to)}
        />
      ))}
      {after}
    </div>
  );
}

/**
 * Review change: icon buttons at the bottom of the web side menu, before the collapse button: Help (it opens the Help
 * menu, shells/HelpMenu.tsx, and is highlighted on C32), Explainer (Explainer Mode on or off, the same switch as in the
 * Help menu), Settings (the open account's settings page, C34 or V24) and Dark (dark mode on or off). Messages and
 * Calendar moved to the top row (SideNavTop).
 */
export function SideNavTools({ helpTo, helpActive = false, settingsActive = false }: { helpTo?: string; helpActive?: boolean; settingsActive?: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, setTheme } = usePrototype();
  const explaining = useExplainerMode();
  const settings = useAccountSettingsPath();
  const onSettings = settingsActive || pathname === settings;
  const onHelp = helpActive || (!!helpTo && pathname === helpTo.split('?')[0]);
  const dark = theme === 'dark';
  return (
    <>
      {helpTo && <HelpMenuButton active={onHelp} />}
      <ToolButton label="Explainer Mode" icon="visibility" pressed={explaining} note={explaining ? 'On' : 'Off'} onClick={() => setExplainerMode(!explaining)} />
      <ToolButton label="Settings" icon="settings" on={onSettings} onClick={() => navigate(settings)} />
      <ToolButton label="Dark Mode" icon={dark ? 'light-mode' : 'dark-mode'} pressed={dark} note={dark ? 'On' : 'Off'} onClick={() => setTheme(dark ? 'light' : 'dark')} />
    </>
  );
}
