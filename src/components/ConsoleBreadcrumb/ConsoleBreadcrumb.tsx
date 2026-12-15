import { createContext, Fragment, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../Icon/Icon';
import './ConsoleBreadcrumb.css';

/**
 * Review change: the Back for every breadcrumb in the app (a back arrow at the start), provided by the app's page frame
 * (WebShell: back to the previous page). Outside it (Storybook) there's no arrow unless onBack is passed.
 */
export const BreadcrumbBackContext = createContext<(() => void) | null>(null);

export type ConsoleBreadcrumbProps = {
  /** Previous place (primary, semibold). Default "Support" */
  parent?: string;
  /** Route for the parent link; when omitted, onParentClick (or plain text) */
  parentTo?: string;
  onParentClick?: () => void;
  /**
   * This screen (muted). Default "Ticket detail". Review change: null for a one-level breadcrumb (a main menu page,
   * e.g. "Jobs"): the parent is then shown as this page, not as a link.
   */
  current?: string | null;
  /**
   * Route for a home icon link before the parent (review change), e.g. the landlord Portfolio; no icon when omitted.
   * `homeLabel` is its accessible name (default "Home").
   */
  homeTo?: string;
  homeLabel?: string;
  /**
   * Review change: places between the parent and this page, each a link (`to` or `onClick`), e.g.
   * Portfolio / 1418 E Roosevelt St / Unit A
   */
  trail?: { label: string; to?: string; onClick?: () => void }[];
  /** Review change: a back arrow before everything else. Default: the page frame's Back (BreadcrumbBackContext); null hides it */
  onBack?: (() => void) | null;
  className?: string;
};

/** HC/Console Breadcrumb (Figma 239:27269) — sits at the top of the support/admin header title block. */
export function ConsoleBreadcrumb({
  parent = 'Support',
  parentTo,
  onParentClick,
  current = 'Ticket detail',
  homeTo,
  homeLabel = 'Home',
  trail = [],
  onBack,
  className,
}: ConsoleBreadcrumbProps) {
  const frameBack = useContext(BreadcrumbBackContext);
  const back = onBack === null ? null : (onBack ?? frameBack);
  return (
    <nav className={['hc-console-breadcrumb', className].filter(Boolean).join(' ')} aria-label="Breadcrumb">
      <ol className="hc-console-breadcrumb__list">
        {back && (
          <li className="hc-console-breadcrumb__back-item">
            <button type="button" className="hc-console-breadcrumb__back" aria-label="Back" title="Back" onClick={back}>
              <Icon name="arrow-back" size={16} />
            </button>
          </li>
        )}
        {homeTo && (
          <>
            <li>
              <Link to={homeTo} className="hc-console-breadcrumb__home" aria-label={homeLabel} title={homeLabel}>
                <Icon name="home" size={16} />
              </Link>
            </li>
            <li className="hc-console-breadcrumb__sep" aria-hidden>
              /
            </li>
          </>
        )}
        {current === null ? (
          <li className="hc-console-breadcrumb__current hc-console-breadcrumb__current--only" aria-current="page">
            {parent}
          </li>
        ) : (
        <li>
          {parentTo ? (
            <Link to={parentTo} className="hc-console-breadcrumb__parent" onClick={onParentClick}>
              {parent}
            </Link>
          ) : onParentClick ? (
            <button type="button" className="hc-console-breadcrumb__parent" onClick={onParentClick}>
              {parent}
            </button>
          ) : (
            <span className="hc-console-breadcrumb__parent">{parent}</span>
          )}
        </li>
        )}
        {trail.map((t) => (
          <Fragment key={t.label}>
            <li className="hc-console-breadcrumb__sep" aria-hidden>
              /
            </li>
            <li>
              {t.to ? (
                <Link to={t.to} className="hc-console-breadcrumb__parent" onClick={t.onClick}>
                  {t.label}
                </Link>
              ) : (
                <button type="button" className="hc-console-breadcrumb__parent" onClick={t.onClick}>
                  {t.label}
                </button>
              )}
            </li>
          </Fragment>
        ))}
        {current !== null && (
          <>
            <li className="hc-console-breadcrumb__sep" aria-hidden>
              /
            </li>
            <li className="hc-console-breadcrumb__current" aria-current="page">
              {current}
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}
