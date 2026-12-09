import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Pagination } from '../../../components/Pagination/Pagination';
import { FormDialog } from '../../shells/EditDialog';
import '../homeowner/_help-articles.css';
import './_pro-tickets.css';

/** A support ticket in the pro's history (placeholder data) */
export type ProTicket = {
  title: string;
  number: string;
  /** What the ticket is about (money, a review, photos …), shown at the start of its row */
  icon: IconName;
  channel: string;
  open: boolean;
  opened: string;
  updated: string;
  /** The conversation, oldest first */
  messages: { from: string; when: string; text: string }[];
};

/** Contact by icons, as on the contact options */
const CHANNEL_ICONS: Record<string, IconName> = { Chat: 'chat', Email: 'email', 'Call me back': 'phone' };

/** Placeholder history: the open chargeback first, then closed tickets, newest first */
export const PRO_TICKETS: ProTicket[] = [
  {
    title: 'Chargeback on J-20931',
    number: 'T-20417',
    icon: 'dollar-sign',
    channel: 'Email',
    open: true,
    opened: 'Nov 19',
    updated: 'Nov 21',
    messages: [
      {
        from: 'You',
        when: 'Nov 19',
        text: 'The homeowner disputed the charge for J-20931. The work was signed off on site. What do you need from me?',
      },
      {
        from: 'Dana, HouseCue support',
        when: 'Nov 21',
        text: 'Thanks. Please add the sign-off and your before and after photos to the job. We send them to the card issuer and reply here when they decide.',
      },
    ],
  },
  {
    title: 'Payout timing',
    number: 'T-20388',
    icon: 'dollar-sign',
    channel: 'Chat',
    open: false,
    opened: 'Nov 12',
    updated: 'Nov 12',
    messages: [
      { from: 'You', when: 'Nov 12', text: 'Why is part of my last payout still held?' },
      {
        from: 'Marco, HouseCue support',
        when: 'Nov 12',
        text: 'We hold 10% of each job until 30 days after the homeowner signs off. It pays out on its own after that.',
      },
    ],
  },
  {
    title: 'Review flagged on my profile',
    number: 'T-20311',
    icon: 'review',
    channel: 'Chat',
    open: false,
    opened: 'Nov 3',
    updated: 'Nov 3',
    messages: [
      { from: 'You', when: 'Nov 3', text: 'A review on my profile is about a job I never did.' },
      {
        from: 'Priya, HouseCue support',
        when: 'Nov 3',
        text: 'We checked and it was left on the wrong pro. It is off your profile and out of your score.',
      },
    ],
  },
  {
    title: 'Instant payout fee',
    number: 'T-20240',
    icon: 'credit-card',
    channel: 'Call me back',
    open: false,
    opened: 'Oct 22',
    updated: 'Oct 22',
    messages: [
      { from: 'You', when: 'Oct 22', text: 'What does an instant payout cost?' },
      {
        from: 'Marco, HouseCue support',
        when: 'Oct 22',
        text: 'We called you back: an instant payout costs 2.5% of the amount. Standard payouts are free.',
      },
    ],
  },
  {
    title: 'Job photos not uploading',
    number: 'T-20197',
    icon: 'visibility',
    channel: 'Chat',
    open: false,
    opened: 'Oct 14',
    updated: 'Oct 14',
    messages: [
      { from: 'You', when: 'Oct 14', text: 'My photos for the water heater job keep failing to upload.' },
      {
        from: 'Dana, HouseCue support',
        when: 'Oct 14',
        text: 'Large photos time out on a weak signal. They uploaded once you were back on Wi-Fi.',
      },
    ],
  },
  {
    title: 'Changing my service area',
    number: 'T-20102',
    icon: 'location',
    channel: 'Email',
    open: false,
    opened: 'Sep 29',
    updated: 'Sep 30',
    messages: [
      { from: 'You', when: 'Sep 29', text: 'I want to take jobs in Tempe as well as Phoenix.' },
      {
        from: 'Priya, HouseCue support',
        when: 'Sep 30',
        text: 'You can add areas yourself under Account, Service area. We added Tempe for you this time.',
      },
    ],
  },
  {
    title: 'Switching to the Pro plan',
    number: 'T-20044',
    icon: 'orders',
    channel: 'Chat',
    open: false,
    opened: 'Sep 18',
    updated: 'Sep 18',
    messages: [
      { from: 'You', when: 'Sep 18', text: 'Is the Pro plan worth it for me?' },
      {
        from: 'Marco, HouseCue support',
        when: 'Sep 18',
        text: 'Pro is $25 a month and the fee drops from 5% to 2.5% of each job, so it pays for itself at about $1,000 of work a month.',
      },
    ],
  },
  {
    title: 'License renewal upload',
    number: 'T-19987',
    icon: 'shield',
    channel: 'Email',
    open: false,
    opened: 'Sep 2',
    updated: 'Sep 2',
    messages: [
      { from: 'You', when: 'Sep 2', text: 'I renewed my contractor license. Where do I upload it?' },
      {
        from: 'Dana, HouseCue support',
        when: 'Sep 2',
        text: 'Under Account, Licenses and insurance. We checked the new one and it is on your profile.',
      },
    ],
  },
];

/**
 * Your tickets on the pro Help and support (V28).
 * Review change: formatted like the Popular articles above it (the same row and column styles from _help-articles.css):
 * each ticket is a row with an icon for what it is about, its title and ticket number, then Updated, Contact by (with
 * the chat, email or phone icon of the contact options) and Status in columns when the card is 600px or wider (column names over them), or under the number when
 * it isn't, and View at the right. View opens the conversation in the shared dialog. A page stepper sits under the last
 * row when there's more than one page. A ticket you send from Contact support goes first.
 */
export function useProTickets({
  tickets,
  perPage,
  columns,
}: {
  tickets: ProTicket[];
  perPage: number;
  columns: boolean;
}) {
  const [page, setPage] = useState(1);
  const [reading, setReading] = useState<ProTicket | null>(null);

  const pageCount = Math.ceil(tickets.length / perPage);
  const current = Math.min(page, Math.max(1, pageCount));
  const shown = tickets.slice((current - 1) * perPage, current * perPage);

  const head = (
    <div key="head" className="hc-help-article hc-help-article--head" aria-hidden>
      <div className="hc-help-article__inner">
        <span className="hc-help-article__name">Ticket</span>
        <span className="hc-help-article__date">Updated</span>
        <span className="hc-help-article__author">Contact by</span>
        <span className="hc-help-article__rating">Status</span>
      </div>
    </div>
  );

  const rows: ReactNode = [
    columns ? head : null,
    ...shown.map((t) => (
      <div key={t.number} className="hc-help-article">
        <div className="hc-help-article__inner">
          <ListRow icon={t.icon} title={t.title} description={`Ticket ${t.number}`} />
          <span className="hc-help-article__meta">
            <span className="hc-help-article__date">
              <span className="hc-help-article__label">Updated </span>
              {t.updated}
            </span>
            <span className="hc-help-article__sep" aria-hidden>
              {' · '}
            </span>
            <span className="hc-help-article__author hc-ticket-channel">
              <Icon name={CHANNEL_ICONS[t.channel] ?? 'chat'} size={16} />
              {t.channel}
            </span>
            <span className={t.open ? 'hc-help-article__rating hc-ticket-status--open' : 'hc-help-article__rating'}>
              {t.open ? 'Open' : 'Closed'}
            </span>
          </span>
          <Button variant="secondary" size="tiny" aria-label={`View ${t.title}`} onClick={() => setReading(t)}>
            View
          </Button>
        </div>
      </div>
    )),
  ];

  const stepper = pageCount > 1 && (
    <Pagination
      className="hc-help-pages"
      page={current}
      pageCount={pageCount}
      onPageChange={setPage}
      label="Ticket pages"
    />
  );

  const dialog = reading && (
    <FormDialog
      title={reading.title}
      description={`Ticket ${reading.number}`}
      fields={[]}
      values={{}}
      width="wide"
      submitLabel="Done"
      cancelLabel={null}
      countsAsEdit={false}
      onSave={() => setReading(null)}
      onCancel={() => setReading(null)}
    >
      <p className="hc-help-read__meta">
        {reading.channel} · {reading.open ? 'Open' : 'Closed'} · opened {reading.opened} · updated {reading.updated}
      </p>
      <div className="hc-help-read hc-ticket-read">
        {reading.messages.map((m) => (
          <section key={`${m.from}-${m.when}-${m.text.slice(0, 12)}`} className="hc-help-read__section">
            <h3 className="hc-medium-semibold">
              {m.from} <span className="hc-small hc-muted">· {m.when}</span>
            </h3>
            <p className="hc-medium">{m.text}</p>
          </section>
        ))}
      </div>
    </FormDialog>
  );

  return { rows, stepper, dialog };
}
