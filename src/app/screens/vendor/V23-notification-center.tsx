import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { PushCard } from '../../../components/PushCard/PushCard';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { getConvo, noticesFor, PRO } from '../../messages/store';
import { screenPath } from '../../prototype/journeys';
import { useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProChip, useProFrom } from './_pro-signup';
import { liveRequests, useLiveRequests } from './_pro-live';
import './V23-notification-center.css';

type Kind = 'Emergency' | 'Request' | 'Payout' | 'Compliance';
type Filter = 'all' | 'unread' | 'requests' | 'money' | 'compliance';
type Alert = {
  id: string;
  when: string;
  kind: Kind;
  web: string;
  title: string;
  body: string;
  /** Deep link: screen code and extra query */
  code: string;
  query?: string;
  /** Minutes before now (review change: so When sorts as a time, not as text) */
  ago: number;
};

/** As drawn; the first two are unread ("Unread · 2") */
const ALERTS: Alert[] = [
  { id: 'burst', when: 'Now', kind: 'Emergency', web: 'Burst pipe near you · 12 minutes to accept · surcharge $150', title: 'Burst pipe near you', body: '12 minutes to accept. Your surcharge: $150.', code: 'V09', query: 'request=burst', ago: 0 },
  { id: 'water-heater', when: '10:42 AM', kind: 'Request', web: 'New request: water heater · Phoenix 85016 · 11 h to quote', title: 'New request: water heater', body: 'Phoenix 85016 · 11 h to quote', code: 'V09', query: 'request=water-heater', ago: 90 },
  { id: 'payout', when: 'Yesterday', kind: 'Payout', web: '$361.80 released · $42.10 held until Dec 20', title: '$361.80 released', body: 'Water heater repair · $42.10 held until Dec 20', code: 'V16', ago: 60 * 24 },
  { id: 'insurance', when: 'Nov 15', kind: 'Compliance', web: 'Insurance expires Dec 1 · upload your renewal', title: 'Insurance expires Dec 1', body: 'Upload your renewal to keep getting requests', code: 'V37', ago: 60 * 24 * 31 },
];

/** Review change: a homeowner changed a request you were asked about (Edit Request, or its deadline); it opens in Messages */
const requestUpdates = (): Alert[] =>
  noticesFor(PRO).map((m) => {
    const what = getConvo(m.convoId)?.title ?? 'request';
    const live = liveRequests().find((r) => r.id && r.ref === getConvo(m.convoId)?.quote);
    const head = m.text.startsWith('Reminder:') ? 'Reminder' : / declined this quote/.test(m.text) ? 'Quote declined' : /behind the others/.test(m.text) ? 'Asked to improve' : 'Updated';
    return { id: m.id, when: 'Now', kind: 'Request', web: `${what} · ${m.text}`, title: `${head}: ${what}`, body: m.text, ...(live ? { code: 'V10', query: `request=${live.id}` } : { code: 'V15', query: `chat=${m.chatId}&c=${m.convoId}` }), ago: 0 };
  });
/** Review change: requests a homeowner sent this visit, still to quote, and quotes they chose */
const liveAlerts = (): Alert[] =>
  liveRequests().flatMap((r): Alert[] =>
    r.state === 'new'
      ? [{ id: `new-${r.id}`, when: 'Now', kind: 'Request', web: `New request: ${r.p.title} · ${r.area}`, title: `New request: ${r.p.title}`, body: r.area, code: 'V09', query: `request=${r.id}`, ago: 0 }]
      : r.state === 'won'
        ? [{ id: `won-${r.id}`, when: 'Now', kind: 'Request', web: `They chose you: ${r.p.title}`, title: `They chose you: ${r.p.title}`, body: 'The visit, what they told you and what you agreed to are on the job.', code: 'V12', query: `job=${r.id}`, ago: 0 }]
        : [],
  );

const TONE: Record<Kind, StatusTone> = { Emergency: 'danger', Request: 'info', Payout: 'success', Compliance: 'warning' };
const IN_FILTER: Record<Exclude<Filter, 'all' | 'unread'>, Kind[]> = {
  requests: ['Emergency', 'Request'],
  money: ['Payout'],
  compliance: ['Compliance'],
};

/**
 * V23 Notification center — Figma J2 mobile 217:13705, web 217:15556 (B7 masters 211:24543 / 211:24544; Empty / Loading /
 * Error 110:18769… / 110:18998…). P0, under Today as drawn (Today active): Today's Notifications button (web) / row
 * (phone) opens it, breadcrumb "Today / Notifications" and back to V08. Review change: Settings' Notifications row (V24)
 * opens it too (?via=settings), then the breadcrumb, back and the active nav item are Account's.
 * Web: "Notifications · All alerts in one list", Mark all read / Settings (→ V24), All / Unread · 2 / Requests / Money /
 * Compliance chips and a When / Type / Alert table. Phone: a HC/Push Card per alert, as drawn (no chips).
 * The note's key states: tap → deep link (the emergency and the request open V09 with that request, the payout V16, the
 * insurance reminder V37), and opening an alert marks it read; unread alerts carry a dot (not drawn); filtering by
 * Unread or type; Mark all read empties Unread ("You're all caught up"). ?state=push-off (not drawn, copy written to the
 * note: push is off, emergencies need it, Turn on push). Empty ("You're all caught up"), loading, error.
 */
export default function NotificationCenter(_: ScreenProps) {
  const { device, screenState: rawState, setScreenState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const screenState = useNewUserState(rawState, ['pro']);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const viaSettings = params.get('via') === 'settings';

  useLiveRequests();
  const alerts = [...liveAlerts(), ...requestUpdates(), ...ALERTS];
  const [filter, setFilter] = useState<Filter>('all');
  // Review change: nothing unread in the empty state (a new pro's)
  const [unread, setUnread] = useState<string[]>(state === 'empty' ? [] : [...[...liveAlerts(), ...requestUpdates()].map((a) => a.id), 'burst', 'water-heater']);
  const [pushOn, setPushOn] = useState(state !== 'push-off');

  const parent = viaSettings ? `${screenPath('V24', 'pro')}${keep}` : `${screenPath('V08', 'pro')}${keep}`;
  const settings = `${screenPath('V24', 'pro')}${keep}`;
  const link = (a: Alert) => {
    const q = [from ? `from=${from}` : '', a.query ?? ''].filter(Boolean).join('&');
    return `${screenPath(a.code, 'pro')}${q ? `?${q}` : ''}`;
  };
  const open = (a: Alert) => {
    setUnread((u) => u.filter((id) => id !== a.id));
    navigate(link(a));
  };

  const shown = alerts.filter((a) =>
    filter === 'all' ? true : filter === 'unread' ? unread.includes(a.id) : IN_FILTER[filter].includes(a.kind),
  );

  const caughtUp = <StateBlock title="You’re all caught up" body="New requests, payouts and reminders show up here." />;
  const stateContent =
    state === 'empty' ? (
      caughtUp
    ) : state === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load notifications"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : state === 'loading' ? (
      <>
        <SkeletonCard label="Loading notifications" />
        <SkeletonCard label="Loading notifications" />
      </>
    ) : null;

  const pushBanner = !pushOn && (
    <Banner tone="warning" title="Push notifications are off">
      Emergency requests need push: they close in minutes.{' '}
      <button type="button" className="hc-v23-link hc-focus-ring" onClick={() => setPushOn(true)}>
        Turn on push
      </button>
    </Banner>
  );
  const pushOnBanner = pushOn && state === 'push-off' && (
    <Banner tone="success" title="Push notifications are on">
      You’ll get emergencies, new requests and payouts on this device.
    </Banner>
  );

  const dot = (a: Alert) =>
    unread.includes(a.id) ? (
      <span className="hc-v23-dot" aria-label="Unread" role="img" />
    ) : (
      <span className="hc-v23-dot hc-v23-dot--read" aria-hidden="true" />
    );

  // Review change: the alerts (the web table and the phone's cards) go through the shared DataTable: search, sort by a
  // column, filter by Type, and drag the web columns into another order. The web's All / Unread / Requests / Money /
  // Compliance chips stay (Unread is more than a type).
  const alertColumns: DataTableColumn<Alert>[] = [
    {
      key: 'when',
      label: 'When',
      className: 'hc-medium-semibold',
      // Older alerts first when sorted up
      value: (a) => -a.ago,
      render: (a) => (
        <span className="hc-v23-when">
          {dot(a)}
          {a.when}
        </span>
      ),
    },
    { key: 'type', label: 'Type', filter: true, value: (a) => a.kind, render: (a) => <StatusPill label={a.kind} tone={TONE[a.kind]} /> },
    {
      key: 'alert',
      label: 'Alert',
      value: (a) => a.web,
      render: (a) => (
        <button type="button" className="hc-v23-open hc-focus-ring" onClick={() => open(a)}>
          {a.web}
        </button>
      ),
    },
  ];
  const alertTable = (list: Alert[], renderList?: (shown: Alert[]) => ReactNode) => (
    <DataTable<Alert>
      id="pro-notifications"
      label="notifications"
      layout={renderList ? 'list' : 'table'}
      renderList={renderList}
      rows={list}
      rowKey={(a) => a.id}
      rowClassName={(a) => (unread.includes(a.id) ? 'is-unread' : undefined)}
      searchText={(a) => [a.when, a.title, a.body, unread.includes(a.id) ? 'Unread' : ''].join(' ')}
      wrapClassName="hc-pro-table hc-v23-table"
      columns={alertColumns}
    />
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active={viaSettings ? 'account' : 'today'} appTitle="Notifications" onBack={() => navigate(parent)}>
        <h1 className="hc-visually-hidden">Notifications</h1>
        {stateContent ?? (
          <>
            {pushBanner}
            {pushOnBanner}
            {alertTable(alerts, (shown) => (
              <ul className="hc-v23-cards">
                {shown.map((a) => (
                  <li key={a.id}>
                    <Link
                      className={`hc-v23-card${unread.includes(a.id) ? ' is-unread' : ''}`}
                      to={link(a)}
                      onClick={() => setUnread((u) => u.filter((id) => id !== a.id))}
                    >
                      <PushCard meta={`${a.when} · ${a.kind}`.toUpperCase()} title={a.title} body={a.body} />
                      {unread.includes(a.id) && <span className="hc-visually-hidden">Unread</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active={viaSettings ? 'account' : 'today'}
      title="Notifications"
      subtitle="All alerts in one list"
      breadcrumb={
        <ConsoleBreadcrumb parent={viaSettings ? 'Account' : 'Today'} parentTo={parent} current="Notifications" />
      }
      actions={
        <>
          <Button variant="secondary" disabled={unread.length === 0 || !!stateContent} onClick={() => setUnread([])}>
            Mark all read
          </Button>
          <Button variant="secondary" onClick={() => navigate(settings)}>
            Settings
          </Button>
        </>
      }
    >
      {pushBanner}
      {pushOnBanner}
      <div className="hc-pro-chips" role="group" aria-label="Show notifications">
        <ProChip label="All" selected={filter === 'all'} onClick={() => setFilter('all')} />
        <ProChip label={`Unread · ${unread.length}`} selected={filter === 'unread'} onClick={() => setFilter('unread')} />
        <ProChip label="Requests" selected={filter === 'requests'} onClick={() => setFilter('requests')} />
        <ProChip label="Money" selected={filter === 'money'} onClick={() => setFilter('money')} />
        <ProChip label="Compliance" selected={filter === 'compliance'} onClick={() => setFilter('compliance')} />
      </div>
      {stateContent ??
        (shown.length === 0 ? (
          caughtUp
        ) : (
          alertTable(shown)
        ))}
    </ProAppWebPage>
  );
}
