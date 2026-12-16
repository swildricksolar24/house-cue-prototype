import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Radio } from '../../../components/Radio/Radio';
import { ConsoleSideNav, type SupportNavKey } from '../../../components/ConsoleSideNav/ConsoleSideNav';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { setSignedInAs } from '../../prototype/accounts';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { NOT_BUILT } from '../../shells/navPaths';
import './_console.css';

/** A support console address */
export const supportPath = (code: string, search = '') => `${screenPath(code, 'support')}${search}`;

/** Ticket detail (SS04) for a ticket; `from` (queue, inbox, chat, job, customer) is where its breadcrumb returns */
export const ticketPath = (id: string, from: string) => supportPath('SS04', `?ticket=${id}&from=${from}`);

/**
 * Where the nav items go. Queue → My queue (SS02), Conversations → Live chats (SS05), People → Customer 360 (SS06),
 * Jobs → Job timeline (SS08), Disputes → Dispute case workspace (SS09), Money → Refunds and credits (SS10), AI agent →
 * Agent conversation review (SS11).
 */
const NAV_CODES: Record<SupportNavKey, string> = {
  queue: 'SS02',
  conversations: 'SS05',
  people: 'SS06',
  jobs: 'SS08',
  disputes: 'SS09',
  money: 'SS10',
  'ai-agent': 'SS11',
};

/** The title on buttons for things the prototype doesn't have (View as user, the admin console) */
export const NEXT_BATCH = NOT_BUILT;

/**
 * The pages a breadcrumb can return to (?from=), with the ticket or job they were showing (?ticket=, ?job=). Every
 * support page carries ?from= on its links, so the breadcrumb is the real path.
 */
const FROM_PAGES: Record<string, { label: string; to: (p: URLSearchParams) => string }> = {
  queue: { label: 'My queue', to: () => supportPath('SS02') },
  inbox: { label: 'Ticket inbox', to: () => supportPath('SS03') },
  escalations: { label: 'Escalations queue', to: () => supportPath('SS15') },
  emergency: { label: 'Emergency dispatch board', to: () => supportPath('SS12') },
  ticket: { label: 'Ticket detail', to: (p) => supportPath('SS04', p.get('ticket') ? `?ticket=${p.get('ticket')}` : '') },
  chat: { label: 'Live chat workspace', to: (p) => supportPath('SS05', p.get('ticket') ? `?ticket=${p.get('ticket')}` : '') },
  people: { label: 'People', to: () => supportPath('SS06') },
  customer: { label: 'Customer 360', to: () => supportPath('SS06', '?person=palm') },
  privacy: { label: 'Privacy and opt-out log', to: () => supportPath('SS22') },
  vendor: { label: 'Vendor 360', to: () => supportPath('SS07') },
  jobs: { label: 'Jobs', to: () => supportPath('SS08') },
  job: { label: 'Job timeline', to: (p) => supportPath('SS08', p.get('job') ? `?job=${p.get('job')}` : '') },
  disputes: { label: 'Disputes', to: () => supportPath('SS09') },
  dispute: { label: 'Dispute case workspace', to: (p) => supportPath('SS09', `?case=${p.get('case') ?? 'J-19004'}`) },
  warranty: { label: 'Warranty claim handling', to: () => supportPath('SS17') },
  refunds: { label: 'Refund and credit tool', to: () => supportPath('SS10') },
  review: { label: 'Agent conversation review', to: () => supportPath('SS11') },
  macros: { label: 'Macros and canned replies', to: () => supportPath('SS13') },
  articles: { label: 'Help article editor', to: () => supportPath('SS14') },
  metrics: { label: 'Support metrics', to: () => supportPath('SS16') },
  proposal: { label: 'Suspension or removal proposal', to: () => supportPath('SS21') },
  identity: { label: 'Identity verification panel', to: () => supportPath('SS20', '?ticket=48190') },
  cancellation: { label: 'Record cancellation', to: (p) => supportPath('SS23', p.get('job') ? `?job=${p.get('job')}` : '') },
  verification: { label: 'Verification adjudication', to: () => supportPath('SS25') },
};

/** The breadcrumb for a page: where it was opened from (?from=), else Support (My queue) */
export function useCrumb(current: string) {
  const [params] = useSearchParams();
  const from = FROM_PAGES[params.get('from') ?? ''];
  return from ? (
    <ConsoleBreadcrumb parent={from.label} parentTo={from.to(params)} current={current} />
  ) : (
    <ConsoleBreadcrumb parent="Support" parentTo={supportPath('SS02')} current={current} />
  );
}

/** One choice from a few, each with an optional line under it (decisions and proposals) */
export function RadioList<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  disabled,
}: {
  legend: ReactNode;
  name: string;
  value: T | '';
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; hint?: ReactNode }[];
  disabled?: boolean;
}) {
  return (
    <fieldset className="hc-support-radios" disabled={disabled}>
      <legend className="hc-large-bold">{legend}</legend>
      {options.map((o) => (
        <div key={o.value} className="hc-support-radios__item">
          <Radio name={name} label={o.label} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.hint && <p className="hc-small hc-muted">{o.hint}</p>}
        </div>
      ))}
    </fieldset>
  );
}

/** A table row that's selected by clicking (the detail shows beside the table) */
export function SelectRowButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="hc-support-table__link hc-support-table__select" onClick={onClick}>
      {children}
    </button>
  );
}

/**
 * Support console page (J3, web only): HC/Console Side Nav (Queue … AI agent, Sign out) and, beside it, the breadcrumb,
 * h1, subtitle and the header buttons (`actions`), then the page. Full width (1440 in Figma), not the centred 1024 area
 * of the signed-in homeowner and pro pages: the console's tables and three-column workspaces need the room.
 * In the prototype's phone view it shows a note instead (the console is for computers).
 */
export function SupportPage({
  active,
  title,
  subtitle,
  breadcrumb,
  actions,
  children,
  className,
}: {
  active?: SupportNavKey;
  title: ReactNode;
  subtitle?: ReactNode;
  breadcrumb: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  if (device === 'mobile') return <SupportPhoneNote />;
  const paths = Object.fromEntries(Object.entries(NAV_CODES).map(([k, code]) => [k, supportPath(code)])) as Record<SupportNavKey, string>;
  return (
    <div className={['hc-web-shell hc-web-shell--app hc-web-shell--page hc-support', className].filter(Boolean).join(' ')}>
      <div className="hc-web-shell__navcol">
        <ConsoleSideNav
          console="support"
          active={active}
          paths={paths}
          logoTo={supportPath('SS02')}
          // Review change: Sign out goes to the site's root, the landing page (was Staff sign-in, SS01), like the
          // prototype's own Sign out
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

/**
 * Staff sign-in and the policy (SS01, SS19; the admin sign-in and first super-admin setup reuse it): no nav, a 640px
 * column. Review change: centred on the screen, up and down as well as across (Figma: at the top of the page), and its
 * content centre-aligned (titles, text, links, buttons; fields and lists stay left-aligned).
 */
export function SupportGatePage({
  title,
  subtitle,
  children,
  narrow = false,
  eyebrow,
  after,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Review change (Staff sign-in redesign): a 440px column, as a sign-in page (review change: no logo) */
  narrow?: boolean;
  /** A small label under the card, e.g. "Support console · Step 1 of 2" (review change: was above the title) */
  eyebrow?: string;
  /** Notes under the card, smaller and muted */
  after?: ReactNode;
}) {
  const { device } = usePrototype();
  if (device === 'mobile') return <SupportPhoneNote />;
  return (
    <main className="hc-support-gate">
      <div className={`hc-support-gate__col${narrow ? ' hc-support-gate__col--narrow' : ''}`}>
        <div className="hc-support__title">
          <h1 className="hc-h2">{title}</h1>
          <p className="hc-medium hc-muted">{subtitle}</p>
        </div>
        {children}
        {eyebrow && <p className="hc-support-gate__eyebrow hc-small">{eyebrow}</p>}
        {after && <div className="hc-support-gate__after hc-small hc-muted">{after}</div>}
      </div>
    </main>
  );
}

/**
 * Phone view: the support console is web only (Figma draws no phone frames), so each support page says so, with a way
 * back to the computer view.
 */
export function SupportPhoneNote({ admin = false }: { admin?: boolean }) {
  const { setDevice } = usePrototype();
  return (
    <MobileShell header={{ title: admin ? 'Admin console' : 'Support console', showBack: false }}>
      <StateBlock
        icon="information"
        title={admin ? 'The admin console is for computers' : 'The support console is for computers'}
        body={
          admin
            ? 'HouseCue admins run the platform, queues and settings on a computer. Turn off phone view to see this page.'
            : 'HouseCue staff work the queue, cases and tools on a computer. Turn off phone view to see this page.'
        }
        actionLabel="Turn off phone view"
        onAction={() => setDevice('web')}
      />
    </MobileShell>
  );
}

/** A table row link cell: opens `to` (the whole row is clickable through it) */
export function RowLink({ to, children }: { to: string; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <a
      href={to}
      className="hc-support-table__link"
      onClick={(e) => {
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

/**
 * A conversation as drawn in the console: the customer's or pro's messages on the left (light, with their name), yours
 * on the right (dark). Not HC/Agent Card and HC/User Bubble: those are the homeowner's chat with the HouseCue agent.
 */
export function SupportThread({ messages }: { messages: { from: string; text: string }[] }) {
  return (
    <ol className="hc-support-thread">
      {messages.map((m, i) => (
        <li key={i} className={`hc-support-msg${m.from === 'You' ? ' hc-support-msg--you' : ''}`}>
          {m.from !== 'You' && <span className="hc-small hc-muted">{m.from}</span>}
          <p className="hc-support-msg__bubble hc-medium">{m.text}</p>
        </li>
      ))}
    </ol>
  );
}
