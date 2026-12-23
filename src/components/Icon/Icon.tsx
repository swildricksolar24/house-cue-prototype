import type { CSSProperties } from 'react';
import './Icon.css';

// HC/Icon (Figma 329:1762): 37 Material-style icons exported at 24px, recolored to currentColor.
// Review change: + phone (a smartphone outline, not in Figma), for phone sign-ins in Sign-in & security.
// Review change: + clock (a clock face, not in Figma; schedule is a calendar), for Time on a task (C12).
// Review change: rating-hollow is an outline star (Figma's export filled the star under its stroke, so it drew solid).
// Review change: + house (a house with a chimney and a window, not in Figma), for the homeowner's Home menu item; home
// stays the Dashboard's icon.
// Review change: + edit (a pencil, Material Symbols style, not in Figma), for editing a room on its page (C64).
// Review change: + arrow-back (a left arrow, Material Symbols style, not in Figma), for Back on the room page (C64).
// Review change: + agent (an AI sparkle, not in Figma), for the Agent menu item and Ask Agent; chat is now Messages.
// Review change: + settings (a gear, Material style, not in Figma), for the Settings menu item.
// Review change: + panel-collapse / panel-expand (a sidebar panel with an arrow, not in Figma), for the side menu's toggle.
// Review change: + filter (a funnel, Material Symbols style, not in Figma), for a table's Filter button (DataTable).
// Review change: + dark-mode (a crescent moon) and light-mode (a sun), Material style, not in Figma, for the account
// menu's Dark Mode / Light Mode item.
// Review change: + sort (an up and a down arrow, Material swap_vert, not in Figma), for a list's Sort button (DataTable).
// Review change: + share (three linked dots), download (an arrow into a tray) and read (an open book), Material style, not
// in Figma, for the document pop-up's icon buttons.
// Review change: + more (three dots, Material style, not in Figma), for a More actions menu (the task page).
// Review change: + warning (a triangle with an exclamation mark, Material style, not in Figma), for Report Emergency.
// Review change: + logout (an arrow out of a door, Material style, not in Figma), for Sign Out in the account menu.
// Review change: + tour (a flag), checklist, sparkle (What's New), bug (Report a Problem), lightbulb (Send Feedback) and
// keyboard, Material style, not in Figma, for the Help menu; play (a play arrow, outlined) and school (a graduation cap)
// for the Resource Hub.
// Review change: + print (a printer, Material style, not in Figma), for Print in the document pop-up.
// Review change: + link (two chain links, Material style, not in Figma), for a web link attached to a task.
// Review change: + megaphone (Material campaign, not in Figma), for Recommend a Pro.
// Review change: + cart (a shopping cart, Material shopping_cart outlined, not in Figma), for Order Part on a task.
// Review change: + quote (a page with a dollar sign, not in Figma), for Quotes; Projects keeps tasks, orders is for receipts.
// Review change: + minus (plus's circle with a minus, not in Figma), for Show Less where plus is More.
// Review change: + flag (not in Figma), for a quote's or project's Deadline.
const raw = import.meta.glob<string>('./svg/*.svg', { query: '?raw', import: 'default', eager: true });

const icons: Record<string, string> = {};
for (const [path, svg] of Object.entries(raw)) {
  const name = path.slice(path.lastIndexOf('/') + 1, -4);
  // Size comes from the wrapper; the 24×24 viewBox scales.
  icons[name] = svg.replace(/width="24" height="24"/, 'width="100%" height="100%"');
}

export const iconNames = Object.keys(icons).sort() as IconName[];

export type IconName =
  | 'account' | 'agent' | 'arrow-back' | 'calendar' | 'cart' | 'caution' | 'clock' | 'chat' | 'check' | 'checkbox' | 'checkbox-checked' | 'close'
  | 'close-small' | 'credit-card' | 'dark-mode' | 'dashboard' | 'data' | 'delete' | 'devices' | 'download' | 'document' | 'dollar-sign' | 'edit'
  | 'email' | 'error' | 'filter' | 'help' | 'home' | 'house' | 'in-process' | 'information' | 'light-mode' | 'link' | 'location' | 'lock' | 'logout' | 'megaphone' | 'more' | 'warning' | 'notification'
  | 'orders' | 'panel-collapse' | 'panel-expand' | 'phone' | 'read' | 'plus' | 'minus' | 'flag' | 'rating-hollow' | 'review' | 'schedule' | 'search' | 'service' | 'settings' | 'share' | 'shield' | 'sort' | 'star'
  | 'success' | 'tasks' | 'users' | 'visibility' | 'tour' | 'checklist' | 'sparkle' | 'bug' | 'lightbulb' | 'keyboard' | 'play' | 'school' | 'print' | 'quote';

export type IconProps = {
  name: IconName;
  /** Figma sizes: 16, 20, 24, 28, 36 */
  size?: 16 | 20 | 24 | 28 | 36;
  /** Accessible label; omit for decorative icons */
  label?: string;
  className?: string;
  style?: CSSProperties;
};

export function Icon({ name, size = 24, label, className, style }: IconProps) {
  return (
    <span
      className={['hc-icon', className].filter(Boolean).join(' ')}
      style={{ width: size, height: size, ...style }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: icons[name] ?? '' }}
    />
  );
}
