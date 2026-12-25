import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Input/Input';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { MY_SCORE, scoreOf, type Answers } from '../../feedback/feedback';
import { AnswerList, Scorecard, WhereToImprove } from '../../feedback/Scorecard';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, useProFrom } from './_pro-signup';
import './V19-reviews-and-performance.css';

type ReplyState = 'draft' | 'replied' | 'held';
type Review = {
  id: string;
  job: string;
  author: string;
  stars: number;
  date: string;
  text: string;
  reply: string;
  status: ReplyState;
  /** What they answered about the job (richer reviews), and what they said only to the pro */
  answers?: Answers;
  privateNote?: string;
};

/** Rows as drawn; Luis M.'s review and reply are invented in the same shape, K. Patel's is held */
const REVIEWS: Review[] = [
  { id: 'dana', job: 'Water heater install', author: 'Dana R.', stars: 5, date: 'Nov 30', text: 'On time, explained everything and cleaned up.', reply: 'Thanks, Dana. Glad it went well.', status: 'draft', answers: { done: 'Yes, on the first visit', quality: 'Excellent', arrival: 'On time', clean: 'Spotless', praise: 'Explained the work,Friendly', price: 'Fair', matched: 'Yes, the same', reply: 'Within an hour', quote: '1–2 days', updates: 'Always', again: 'Definitely' } },
  { id: 'luis', job: 'Leak repair', author: 'Luis M.', stars: 4, date: 'Nov 22', text: 'Fixed the leak quickly. The arrival window was long.', reply: 'Thanks, Luis. We’re tightening our arrival windows.', status: 'replied', answers: { done: 'Yes, on the first visit', quality: 'Good', arrival: 'A little late', price: 'Fair', matched: 'Yes, the same', reply: 'Same day', quote: 'Same day', updates: 'Not often', again: 'Maybe' }, privateNote: 'A text when you’re running late would help.' },
  { id: 'patel', job: 'Drain clearing', author: 'K. Patel', stars: 2, date: 'Nov 18', text: '', reply: '', status: 'held' },
];

const LABEL: Record<ReplyState, string> = { draft: 'Draft', replied: 'Replied', held: 'Held (dispute)' };
const TONE: Record<ReplyState, StatusTone> = { draft: 'neutral', replied: 'success', held: 'warning' };

/**
 * V19 Reviews and performance — Figma J2 mobile 217:10733, web 217:11845 (B11 section 69:2246, masters 211:44890 /
 * 211:44891; Empty / Loading / Error 120:3557… / 120:3604…). P0, under Account as drawn (Account active): breadcrumb
 * "Account / Reviews and performance" (Account → V24); the phone's back arrow goes to V24.
 * Web: the Review / Stars / Date / Reply table (rows select a review), HouseCue job reviews (★ 4.8 average · 212 reviews,
 * separate from the Network score), Reply to <name> with Your public reply, Reply / Report review, and Worked nearby
 * (14 jobs in the last 90 days). Signed-in web pages stack their columns, so the side cards sit under the table.
 * Phone: HouseCue rating / Reviews tiles, the latest review with Your public reply, Reply / Report, Worked nearby, and
 * the held-review note.
 * The note's key states: Reply, one per review (posting turns the row to Replied and shows the reply read-only); Report
 * (→ a banner; moderation is AD14, an admin screen); Held while a dispute is open (K. Patel's row: no text, no reply).
 * Review changes: "My score and tier (V36)" is a link to V36, without the code; "(AD14)" dropped from the moderation
 * note; the phone's "14 jobs completed in the last 90 days" (link-coloured in Figma) opens Jobs (V11).
 * Review change (richer reviews): What Homeowners Said is the scorecard homeowners see on the pro's profile, from the
 * questions they answer when a job is closed out; Where to Improve is its three lowest with a tip each; a selected review
 * shows its answers and any private note.
 * States: empty ("No HouseCue job reviews yet", rating — and 0 reviews on the phone), loading, error ("Couldn't load your
 * reviews"). Not drawn: an edited review's history.
 */
export default function ReviewsAndPerformance(_: ScreenProps) {
  const { device, screenState: rawState, setScreenState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const screenState = useNewUserState(rawState, ['pro']);
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  const [selected, setSelected] = useState(REVIEWS[0].id);
  const [status, setStatus] = useState<Record<string, ReplyState>>(() => Object.fromEntries(REVIEWS.map((r) => [r.id, r.status])));
  // Review change: draft replies start blank for everyone (the drawn reply is the placeholder) and the sample reply is
  // the helper menu's Pro Demo fill-in; posted replies stay
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(REVIEWS.map((r) => [r.id, r.status === 'draft' ? '' : r.reply])),
  );
  const [notice, setNotice] = useState<{ kind: 'replied' | 'reported'; name: string } | null>(null);

  const account = `${screenPath('V24', 'pro')}${keep}`;
  const score = `${screenPath('V36', 'pro')}${keep}`;
  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  const review = REVIEWS.find((r) => r.id === selected) ?? REVIEWS[0];
  const current = status[review.id];

  // The reply field shows only with the reviews (no empty / loading / error state) while the selected review is a draft
  const replying = !['empty', 'error', 'loading'].includes(state) && current === 'draft';
  useDemoActions(
    replying ? [{ label: 'Pro Demo', onClick: () => setDrafts((d) => ({ ...d, [review.id]: review.reply })) }] : [],
  );

  const reply = () => {
    setStatus((s) => ({ ...s, [review.id]: 'replied' }));
    setNotice({ kind: 'replied', name: review.author });
  };
  const report = () => setNotice({ kind: 'reported', name: review.author });

  const empty = <StateBlock title="No HouseCue job reviews yet" body="Reviews from completed HouseCue jobs show here. Until then homeowners see “New on HouseCue”." />;
  const stateContent =
    state === 'empty' ? (
      empty
    ) : state === 'error' ? (
      <StateBlock kind="error" title="Couldn’t load your reviews" body="Check your connection and try again." actionLabel="Try again" onAction={() => setScreenState('default')} />
    ) : state === 'loading' ? (
      <>
        <SkeletonCard label="Loading reviews" />
        <SkeletonCard label="Loading reviews" />
      </>
    ) : null;

  const noticeBanner =
    notice?.kind === 'replied' ? (
      <Banner tone="success" title={`Reply posted to ${notice.name}`}>
        Homeowners see it under the review. Replies are moderated like reviews.
      </Banner>
    ) : notice?.kind === 'reported' ? (
      <Banner tone="info" title={`Review by ${notice.name} reported`}>
        Moderation checks it. It stays up until they decide.
      </Banner>
    ) : null;

  // The selected review: its text, then the reply (a field while it's a draft, read-only once posted)
  const replyBlock =
    current === 'held' ? (
      <p className="hc-small hc-muted">Held while a dispute is open. It publishes, or is removed, when the dispute closes.</p>
    ) : (
      <>
        {current === 'draft' ? (
          <Input
            label="Your public reply" required
            placeholder={review.reply ? `e.g. ${review.reply}` : undefined}
            value={drafts[review.id]}
            onValueChange={(v) => setDrafts((d) => ({ ...d, [review.id]: v }))}
          />
        ) : (
          <div className="hc-v19-reply">
            <p className="hc-small hc-muted">Your public reply</p>
            <p className="hc-medium">{drafts[review.id]}</p>
          </div>
        )}
        <div className="hc-pro-buttons">
          {current === 'draft' && (
            <Button disabled={drafts[review.id].trim() === ''} onClick={reply}>
              Reply
            </Button>
          )}
          <Button variant="secondary" onClick={report}>
            {mobile ? 'Report' : 'Report review'}
          </Button>
        </div>
      </>
    );

  const card = scoreOf(MY_SCORE, []);
  const scoreCards = (
    <>
      <ProCard title="What Homeowners Said">
        <p className="hc-small hc-muted">From {card.count} finished jobs. Homeowners see this on your profile.</p>
        <Scorecard score={card} />
      </ProCard>
      <ProCard title="Where to Improve">
        <p className="hc-small hc-muted">Your three lowest. Only you see this.</p>
        <WhereToImprove score={card} />
      </ProCard>
    </>
  );
  const details = (r: Review) =>
    r.answers && (
      <>
        <AnswerList answers={r.answers} />
        {r.privateNote && (
          <div className="hc-v19-reply">
            <p className="hc-small hc-muted">Private note to you</p>
            <p className="hc-medium">{r.privateNote}</p>
          </div>
        )}
      </>
    );

  const workedNearby = (text: string) => (
    <ProCard title="Worked nearby">
      <p className="hc-small hc-muted">{text}</p>
      {mobile ? (
        <Link className="hc-v19-link hc-focus-ring hc-medium-semibold" to={jobs}>
          14 jobs completed in the last 90 days
        </Link>
      ) : (
        <ProKeyValues rows={[{ key: 'Jobs completed, last 90 days', value: '14' }]} />
      )}
    </ProCard>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle="Reviews and performance" onBack={() => navigate(account)}>
        <h1 className="hc-visually-hidden">Reviews and performance</h1>
        {state === 'empty' ? (
          <>
            <div className="hc-v19-stats">
              <StatTile label="HouseCue rating" value="—" />
              <StatTile label="Reviews" value="0" />
            </div>
            {empty}
          </>
        ) : (
          stateContent ?? (
            <>
              {noticeBanner}
              <div className="hc-v19-stats">
                <StatTile label="HouseCue rating" value="4.8" />
                <StatTile label="Reviews" value="212" />
              </div>
              {scoreCards}
              <ProCard title={`★★★★★ · ${REVIEWS[0].job}`}>
                <p className="hc-medium">{REVIEWS[0].text}</p>
                <p className="hc-small hc-muted">
                  {REVIEWS[0].author} · {REVIEWS[0].date}
                </p>
                {details(REVIEWS[0])}
                {replyBlock}
              </ProCard>
              {workedNearby(
                'Homeowners see “N recent jobs within 2 miles” on your quotes: your signed-off HouseCue jobs within 2 miles of their home in the last 90 days. Count only, never addresses.',
              )}
              <Banner tone="info">A review posted during an open dispute is held until the dispute closes.</Banner>
            </>
          )
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="Reviews and performance"
      subtitle="Public HouseCue job reviews, shown to homeowners beside your Network score and never blended into it"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Reviews and performance" />}
    >
      {stateContent ?? (
        <>
          {noticeBanner}
          <div className="hc-web__cols">
            <div className="hc-web__col">
              {/* Review change: the reviews go through the shared DataTable: search, sort by a column, filter by Stars
                  and Reply, and drag the columns into another order. The review names still select a review. */}
              <DataTable<Review>
                id="pro-reviews"
                label="reviews"
                rows={REVIEWS}
                rowKey={(r) => r.id}
                rowClassName={(r) => (r.id === selected ? 'is-selected' : undefined)}
                searchText={(r) => [r.text, drafts[r.id]].join(' ')}
                wrapClassName="hc-pro-table hc-v19-table"
                columns={[
                  {
                    key: 'review',
                    label: 'Review',
                    className: 'hc-medium-semibold',
                    value: (r) => `${r.job} · ${r.author}`,
                    render: (r) => (
                      <button type="button" className="hc-v19-pick hc-focus-ring" aria-pressed={r.id === selected} onClick={() => setSelected(r.id)}>
                        {r.job} · {r.author}
                      </button>
                    ),
                  },
                  { key: 'stars', label: 'Stars', filter: true, value: (r) => r.stars, render: (r) => r.stars },
                  // The sample dates are this year's (Nov 30): sorted as dates
                  { key: 'date', label: 'Date', value: (r) => Date.parse(`${r.date}, 2026`), render: (r) => r.date },
                  {
                    key: 'reply',
                    label: 'Reply',
                    filter: true,
                    value: (r) => LABEL[status[r.id]],
                    render: (r) => <StatusPill label={LABEL[status[r.id]]} tone={TONE[status[r.id]]} />,
                  },
                ]}
              />
              {scoreCards}
            </div>
            <div className="hc-web__col">
              <ProCard title="HouseCue job reviews">
                <p className="hc-medium">★ 4.8 average · 212 reviews</p>
                <p className="hc-small hc-muted">
                  Shown on your profile and quote rows, separate from your Network score (92). Your score and tier are on{' '}
                  <Link className="hc-v19-link hc-focus-ring" to={score}>
                    My score and tier
                  </Link>
                  .
                </p>
              </ProCard>
              <ProCard title={current === 'held' ? `Review by ${review.author}` : `Reply to ${review.author}`}>
                {review.text && <p className="hc-medium">{review.text}</p>}
                {details(review)}
                {replyBlock}
                <p className="hc-small hc-muted">One public reply per review. Reports go to moderation.</p>
              </ProCard>
              {workedNearby(
                'On each quote, homeowners see “N recent jobs within 2 miles”: your signed-off HouseCue jobs within 2 miles (straight line) of their home in the last 90 days. Count only; no addresses. Hidden when 0.',
              )}
            </div>
          </div>
        </>
      )}
    </ProAppWebPage>
  );
}
