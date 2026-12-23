import type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
import { chipChildren } from '../chipCase';
import './Chip.css';

export type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Chosen: selected fill, link-blue border and label */
  selected?: boolean;
  /** Medium (default, 44px row: 12px × 16px, Medium Semibold) or small (filter rows above a list: 4px × 12px, Small Semibold) */
  size?: 'medium' | 'small';
};

/**
 * HC/Chip — a pill button for picking one or more short options (filters, time slots, tags, tabs).
 * No Figma component yet: built from the chips the screens drew (C05, C13, C16, C21, C24, C33, C40, C42, X10, …).
 * Its words show in Title Case (chipCase.ts).
 * The caller sets the semantics: a toggle gets aria-pressed (the default when `selected` is given and no role is set),
 * a radio group passes role="radio" + aria-checked, a tab list role="tab" + aria-selected.
 */
export function Chip({ selected, size = 'medium', className, type = 'button', children, ...props }: ChipProps) {
  const role = props.role;
  const pressed = selected !== undefined && !role && props['aria-pressed'] === undefined ? selected : props['aria-pressed'];
  return (
    <button
      {...props}
      type={type}
      aria-pressed={pressed}
      className={['hc-chip', size === 'small' && 'hc-chip--small', selected && 'hc-chip--selected', className].filter(Boolean).join(' ')}
    >
      {chipChildren(children)}
    </button>
  );
}

export type ChipGroupProps = HTMLAttributes<HTMLDivElement> & {
  /** One row that scrolls sideways (no scrollbar) instead of wrapping — for filter rows on a phone */
  scroll?: boolean;
};

/** A row of chips, 8px apart; wraps onto more lines unless `scroll` */
export function ChipGroup({ scroll, className, ...props }: ChipGroupProps) {
  return <div {...props} className={['hc-chip-group', scroll && 'hc-chip-group--scroll', className].filter(Boolean).join(' ')} />;
}
