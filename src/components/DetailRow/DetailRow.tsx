import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../Icon/Icon';
import './DetailRow.css';

export type DetailRowProps = {
  /** Field name; inferred values add a source note here (e.g. "Year built · from county records") */
  label: ReactNode;
  value: ReactNode;
  /** Action text, shown when onAction or actionTo is set */
  actionLabel?: string;
  onAction?: () => void;
  /** Router path for the action (prototype navigation) */
  actionTo?: string;
  /** Show the action, greyed out, when the design draws it but it has nothing to do yet */
  actionDisabled?: boolean;
  /** Review change: the action as a pencil icon, not text (actionLabel and the row's label name it for screen readers) */
  actionIcon?: boolean;
  /** Optional icon at the left, in a 40px tile (e.g. <Icon name="calendar" size={20} />); not in the Figma spec */
  icon?: ReactNode;
  className?: string;
};

/** HC/Detail Row (Figma 6:128) — read-and-confirm row: label, value, Edit (C04 home details). */
export function DetailRow({ label, value, actionLabel = 'Edit', onAction, actionTo, actionDisabled, actionIcon, icon, className }: DetailRowProps) {
  // Review change: an Edit action is always a pencil icon (named in its tooltip and for screen readers); other actions
  // (Set, Add, Undo, …) stay text. actionIcon={false} keeps the word.
  actionIcon = actionIcon ?? actionLabel === 'Edit';
  const actionClass = actionIcon ? 'hc-detail-row__action hc-detail-row__action--icon' : 'hc-detail-row__action';
  const a11y = actionIcon ? { 'aria-label': typeof label === 'string' ? `${actionLabel} ${label}` : actionLabel, title: actionLabel } : {};
  const content = actionIcon ? <Icon name="edit" size={20} /> : actionLabel;
  return (
    <div className={['hc-detail-row', className].filter(Boolean).join(' ')}>
      {icon && (
        <span className="hc-detail-row__icon" aria-hidden>
          {icon}
        </span>
      )}
      <div className="hc-detail-row__text">
        <span className="hc-detail-row__label">{label}</span>
        <span className="hc-detail-row__value">{value}</span>
      </div>
      {actionDisabled ? (
        <button type="button" className={actionClass} disabled {...a11y}>
          {content}
        </button>
      ) : actionTo ? (
        <Link className={actionClass} to={actionTo} {...a11y}>
          {content}
        </Link>
      ) : onAction ? (
        <button type="button" className={actionClass} onClick={onAction} {...a11y}>
          {content}
        </button>
      ) : null}
    </div>
  );
}
