import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ConsoleSideNav, type AdminNavKey } from '../../../components/ConsoleSideNav/ConsoleSideNav';
import { setSignedInAs } from '../../prototype/accounts';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { SupportPhoneNote } from '../support/_console';
import '../support/_console.css';
import './_admin.css';

/**
 * J4 Admin console helpers. The admin pages use the support console's layout and shared classes (_console.css:
 * hc-support-table, hc-support-kv, hc-support-tabs, hc-support__grid2 / __grid3 / __tiles / __stack, hc-support-actions)
 * so both consoles look the same; admin-only styles go in _admin.css or the screen's own CSS (hc-<code>-).
 */

/** An admin console address, e.g. adminPath('AD04', '?vendor=v1&from=overview') */
export const adminPath = (code: string, search = '') => `${screenPath(code, 'admin')}${search}`;

/**
 * Where the nav items go: Platform → Operations overview (AD01), People → User management (AD02), Vendors → Vendor
 * verification queue (AD04), Money → Payments and holdback ledger (AD07), Disputes → Dispute decisions and appeals
 * (AD09), AI agent → Agent action audit log (AD10).
 */
export const ADMIN_NAV: Record<AdminNavKey, string> = {
  platform: 'AD01',
  people: 'AD02',
  vendors: 'AD04',
  money: 'AD07',
  disputes: 'AD09',
  'ai-agent': 'AD10',
};

/**
 * The pages an admin breadcrumb can return to (?from=). Every admin page carries ?from=<key> on its links so the
 * breadcrumb is the real path. Add a key here when a new page links onward.
 */
const FROM_PAGES: Record<string, { label: string; to: (p: URLSearchParams) => string }> = {
  overview: { label: 'Operations overview', to: () => adminPath('AD01') },
  connections: { label: 'Provider connections', to: () => adminPath('AD30') },
  verification: { label: 'Vendor verification queue', to: () => adminPath('AD04') },
  compliance: { label: 'Vendor compliance detail', to: (p) => adminPath('AD05', p.get('vendor') ? `?vendor=${p.get('vendor')}` : '') },
  background: { label: 'Background check tracker', to: () => adminPath('AD06') },
  fraud: { label: 'Fraud queue', to: () => adminPath('AD26') },
  reviews: { label: 'Review moderation', to: () => adminPath('AD14') },
  messages: { label: 'Message moderation', to: () => adminPath('AD19') },
  privacy: { label: 'Privacy requests', to: () => adminPath('AD15') },
  users: { label: 'User management', to: () => adminPath('AD02') },
  disputes: { label: 'Dispute decisions and appeals', to: () => adminPath('AD09') },
  ledger: { label: 'Payments and holdback ledger', to: () => adminPath('AD07') },
  audit: { label: 'Agent action audit log', to: () => adminPath('AD10') },
  'view-as': { label: 'View as user', to: (p) => adminPath('AD27', p.get('user') ? `?user=${p.get('user')}` : '') },
  dispute: { label: 'Dispute decisions and appeals', to: (p) => adminPath('AD09', p.get('case') ? `?case=${p.get('case')}` : '') },
  payouts: { label: 'Payout release and overrides', to: () => adminPath('AD08') },
  clawbacks: { label: 'Clawbacks and freezes', to: () => adminPath('AD33') },
  subscriptions: { label: 'Vendor subscriptions', to: () => adminPath('AD37') },
  fees: { label: 'Fees, pricing, surge rules', to: () => adminPath('AD17') },
  promotions: { label: 'Promotions and savings guarantee', to: () => adminPath('AD20') },
  'kill-switch': { label: 'Agent kill switch', to: () => adminPath('AD24') },
  'system-audit': { label: 'System audit log', to: () => adminPath('AD16') },
  policy: { label: 'Agent policy and guardrails', to: () => adminPath('AD11') },
  'score-params': { label: 'Customer score parameters', to: () => adminPath('AD38') },
  skills: { label: 'Agent skills registry', to: () => adminPath('AD42') },
  beta: { label: 'Beta and rater oversight', to: () => adminPath('AD43') },
  flags: { label: 'Feature flags and app config', to: () => adminPath('AD22') },
  guides: { label: 'Guide suggestion review', to: () => adminPath('AD41') },
  roles: { label: 'Staff roles and permissions', to: () => adminPath('AD03') },
  assignment: { label: 'Queue, metro and language assignment', to: () => adminPath('AD31') },
  routing: { label: 'Routing rules and SLA targets', to: () => adminPath('AD32') },
  scoring: { label: 'Scoring and tier configuration', to: () => adminPath('AD25') },
  corrections: { label: 'Score input correction', to: () => adminPath('AD36') },
  metros: { label: 'Metro and coverage manager', to: () => adminPath('AD12') },
  catalog: { label: 'Service catalog and maintenance templates', to: () => adminPath('AD13') },
  templates: { label: 'Content and notification templates', to: () => adminPath('AD18') },
  reports: { label: 'Reports and exports', to: () => adminPath('AD21') },
  partners: { label: 'Partner programs', to: () => adminPath('AD34') },
  affiliates: { label: 'Affiliate partners', to: () => adminPath('AD28') },
  licensing: { label: 'Data licensing', to: () => adminPath('AD35') },
};

/** The breadcrumb for an admin page: where it was opened from (?from=), else Admin (Operations overview) */
export function useAdminCrumb(current: string) {
  const [params] = useSearchParams();
  const from = FROM_PAGES[params.get('from') ?? ''];
  return from ? (
    <ConsoleBreadcrumb parent={from.label} parentTo={from.to(params)} current={current} />
  ) : (
    <ConsoleBreadcrumb parent="Admin" parentTo={adminPath('AD01')} current={current} />
  );
}

/**
 * Admin console page (J4, web only): HC/Console Side Nav (Admin: Platform … AI agent, Sign out) and, beside it, the
 * breadcrumb, h1, subtitle and the header buttons (`actions`), then the page. Same centred 1024px area as the support
 * console and the signed-in homeowner and pro pages (the content column is about 726px wide at 1440: Figma's 1440
 * tables are redesigned to fit). In phone view it shows a note instead (the console is for computers).
 */
export function AdminPage({
  active,
  title,
  subtitle,
  breadcrumb,
  actions,
  children,
  className,
}: {
  active?: AdminNavKey;
  title: ReactNode;
  subtitle?: ReactNode;
  breadcrumb: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  if (device === 'mobile') return <SupportPhoneNote admin />;
  const paths = Object.fromEntries(Object.entries(ADMIN_NAV).map(([k, code]) => [k, adminPath(code)])) as Record<AdminNavKey, string>;
  return (
    <div className={['hc-web-shell hc-web-shell--app hc-web-shell--page hc-support hc-admin', className].filter(Boolean).join(' ')}>
      <div className="hc-web-shell__navcol">
        <ConsoleSideNav
          console="admin"
          active={active}
          paths={paths}
          logoTo={adminPath('AD01')}
          signOutTo="/"
          onSignOut={() => {
            setSignedInAs(null);
            navigate('/');
          }}
          className="hc-web-shell__nav"
        />
      </div>
      <main className="hc-web-shell__main hc-support__main">
        <div className="hc-support__head">
          <div className="hc-support__title">
            {breadcrumb}
            <h1 className="hc-h2">{title}</h1>
            {subtitle && <p className="hc-medium hc-muted">{subtitle}</p>}
          </div>
          {actions && <div className="hc-support__actions">{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}

/** A table row link cell that opens `to` (React Router, no page load) */
export { RowLink, RadioList, SelectRowButton, SupportGatePage as AdminGatePage } from '../support/_console';
