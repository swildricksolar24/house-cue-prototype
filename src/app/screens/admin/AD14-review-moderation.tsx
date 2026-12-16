import { Fragment, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { AdminPage, useAdminCrumb } from './_admin';
import { setModerationMark, useModerationMarks } from './_moderation-data';
import './AD14-review-moderation.css';

type Fact = [string, string];
type Item = {
  id: string;
  /** Table title, e.g. ★1 “Never showed up…” */
  title: string;
  /** The whole review or profile text */
  text: string;
  vendor: string;
  flag: string;
  flagTone: StatusTone;
  age: string;
  facts: Fact[];
};

const REVIEWS: Item[] = [
  {
    id: 'r1',
    title: '★1 “Never showed up…”',
    text: '“Never showed up for the first slot and didn’t call. Came the next day and fixed the leak, but I lost a day off work.”',
    vendor: 'Ironwood Plumbing',
    flag: 'Vendor flagged',
    flagTone: 'warning',
    age: '1 d',
    facts: [
      ['Job', 'J-18820 · completed and signed off'],
      ['Homeowner history', '6 jobs · 0 disputes'],
      ['Vendor history', '212 reviews · ★4.7'],
    ],
  },
  {
    id: 'r2',
    title: '★5 “Pay cash for 10% off”',
    text: '“Great work on the water heater. He said to pay cash for 10% off next time, so we will.”',
    vendor: 'Zephyrline HVAC',
    flag: 'Off-platform',
    flagTone: 'danger',
    age: '3 h',
    facts: [
      ['Job', 'J-19140 · completed and signed off'],
      ['Homeowner history', '2 jobs · 0 disputes'],
      ['Vendor history', '48 reviews · ★4.9'],
    ],
  },
  {
    id: 'r3',
    title: '★2 “Rude on the phone”',
    text: '“Rude on the phone when I asked about the price. The work itself was fine.”',
    vendor: 'Saguaro Handyman Co.',
    flag: 'Auto: wording',
    flagTone: 'warning',
    age: '2 d',
    facts: [
      ['Job', 'J-18702 · completed and signed off'],
      ['Homeowner history', '3 jobs · 1 dispute'],
      ['Vendor history', '96 reviews · ★4.5'],
    ],
  },
  {
    id: 'r4',
    title: '★1 “Total scam, avoid”',
    text: '“Total scam, avoid. Charged for a part they never put in.”',
    vendor: 'Old Pueblo Roofing',
    flag: 'Auto: wording',
    flagTone: 'warning',
    age: '5 h',
    facts: [
      ['Job', 'J-19088 · in dispute'],
      ['Homeowner history', '1 job · 1 dispute'],
      ['Vendor history', '31 reviews · ★4.6'],
    ],
  },
  {
    id: 'r5',
    title: '★4 “Venmo him the rest”',
    text: '“Quick and tidy. He asked us to Venmo him the rest after the visit.”',
    vendor: 'Desert Bloom Pools',
    flag: 'Off-platform',
    flagTone: 'danger',
    age: '8 h',
    facts: [
      ['Job', 'J-19112 · completed and signed off'],
      ['Homeowner history', '4 jobs · 0 disputes'],
      ['Vendor history', '57 reviews · ★4.8'],
    ],
  },
  {
    id: 'r6',
    title: '★1 “Charged me twice”',
    text: '“Charged me twice for the same visit. Support refunded one, but still.”',
    vendor: 'Camelback Cooling',
    flag: 'Vendor flagged',
    flagTone: 'warning',
    age: '4 d',
    facts: [
      ['Job', 'J-18641 · refunded in part'],
      ['Homeowner history', '9 jobs · 0 disputes'],
      ['Vendor history', '140 reviews · ★4.6'],
    ],
  },
];

const PROFILE: Item[] = [
  {
    id: 'p1',
    title: 'Bio: “Text me for cash rates”',
    text: '“Family-run since 2009. Text me for cash rates on weekly pool service.”',
    vendor: 'Desert Bloom Pools',
    flag: 'Off-platform',
    flagTone: 'danger',
    age: '6 h',
    facts: [
      ['Where', 'Profile · About'],
      ['Changed', 'Today, 6:12 am'],
      ['Vendor history', '57 reviews · ★4.8'],
    ],
  },
  {
    id: 'p2',
    title: 'Photo: another company’s truck',
    text: 'Gallery photo 3 of 8 shows a truck with another roofing company’s name on it.',
    vendor: 'Old Pueblo Roofing',
    flag: 'Reported',
    flagTone: 'warning',
    age: '1 d',
    facts: [
      ['Where', 'Profile · Gallery'],
      ['Reported by', 'Copper State Plumbing'],
      ['Vendor history', '31 reviews · ★4.6'],
    ],
  },
];

const OUTCOME: Record<string, { label: string; tone: StatusTone; note: string }> = {
  keep: { label: 'Kept', tone: 'success', note: 'Kept as it is' },
  edit: { label: 'Edit asked', tone: 'info', note: 'Asked the author to edit it' },
  remove: { label: 'Removed', tone: 'neutral', note: 'Removed; the author was told why' },
};

type Tab = 'reviews' | 'profile';

/** A vendor's name as an owner: "Ironwood Plumbing" → "Ironwood Plumbing’s", "Desert Bloom Pools" → "Desert Bloom Pools’" */
const poss = (name: string) => (name.endsWith('s') ? `${name}’` : `${name}’s`);

/**
 * AD14 Review moderation — Figma web 215:961 (J4 Admin, AW22). Flagged reviews and profile content. Nav: Platform, as
 * Figma highlights.
 * Review change (redesign for the ~726px content column): Figma draws the table with the open review in a 440px card
 * beside it. Here a review opens under its own row: the review in full, its facts (job, homeowner and vendor history) in
 * three columns, then Keep, Ask author to edit and Remove with the rule under them.
 * Review change: Figma's Vendor column says "Vendor" on every row; the rows name the vendor (invented names).
 * Review change: Figma counts "Reviews · 6" and "Profile content · 2" and draws three reviews; three more reviews and the
 * two profile items fill the counts. The chips count what's still flagged, so they go down as you decide.
 * Review change (actions, Figma draws the buttons only): Keep → Kept; Ask author to edit → Edit asked; Remove asks to
 * confirm first (a destructive action), then → Removed. The outcome replaces the flag in the Flag column, and a decided
 * row has Undo.
 * Review change: the Empty, Loading and Error frames keep the review card beside an empty table; here the table area
 * alone shows the state (?state=empty / loading / error), and Try again reloads.
 */
export default function ReviewModeration(_: ScreenProps) {
  const { screenState, setScreenState } = usePrototype();
  const marks = useModerationMarks();
  const [tab, setTab] = useState<Tab>('reviews');
  const [open, setOpen] = useState<string | null>(REVIEWS[0].id);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const empty = screenState === 'empty';
  const reviews = empty ? [] : REVIEWS;
  const profile = empty ? [] : PROFILE;
  const outcome = (i: Item) => marks[`review:${i.id}`];
  const flagged = (list: Item[]) => list.filter((i) => !outcome(i)).length;
  const rows = tab === 'reviews' ? reviews : profile;
  const noun = tab === 'reviews' ? 'review' : 'profile item';

  const decide = (i: Item, key: keyof typeof OUTCOME) => {
    setModerationMark(`review:${i.id}`, key);
    setConfirming(null);
    setNote(
      key === 'keep'
        ? `Kept ${i.title} on ${poss(i.vendor)} profile.`
        : key === 'edit'
          ? `Asked the author of ${i.title} to edit it.`
          : `Removed ${i.title} from ${poss(i.vendor)} profile.`,
    );
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    setOpen((t === 'reviews' ? REVIEWS : PROFILE)[0].id);
    setConfirming(null);
  };

  const table = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad14-table">
        <thead>
          <tr>
            <th scope="col">{tab === 'reviews' ? 'Review' : 'Content'}</th>
            <th scope="col">Vendor</th>
            <th scope="col">Flag</th>
            <th scope="col">Age</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => {
            const expanded = i.id === open;
            const o = outcome(i);
            return (
              <Fragment key={i.id}>
                <tr className={[expanded ? 'is-current' : '', o ? 'hc-ad14-done-row' : ''].filter(Boolean).join(' ') || undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-ad14-title"
                      aria-expanded={expanded}
                      aria-controls={`hc-ad14-${i.id}`}
                      onClick={() => {
                        setOpen(expanded ? null : i.id);
                        setConfirming(null);
                      }}
                    >
                      {i.title}
                    </button>
                  </th>
                  <td>{i.vendor}</td>
                  <td className="hc-admin-nowrap">
                    {o ? <StatusPill label={OUTCOME[o].label} tone={OUTCOME[o].tone} /> : <StatusPill label={i.flag} tone={i.flagTone} />}
                  </td>
                  <td className="hc-admin-nowrap">{i.age}</td>
                </tr>
                {expanded && (
                  <tr id={`hc-ad14-${i.id}`} className="hc-ad14-detail is-current">
                    <td colSpan={4}>
                      <div className="hc-ad14-detail__body">
                        <p className="hc-medium hc-ad14-quote">{i.text}</p>
                        <dl className="hc-ad14-facts">
                          {[...i.facts, ...(o ? [['Flag', i.flag] as Fact] : [])].map(([k, v]) => (
                            <div key={k}>
                              <dt className="hc-small hc-muted">{k}</dt>
                              <dd className="hc-medium-semibold">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        {o ? (
                          <div className="hc-ad14-act">
                            <p className="hc-small hc-muted">{OUTCOME[o].note}.</p>
                            <Button size="small" variant="secondary" onClick={() => setModerationMark(`review:${i.id}`, null)}>
                              Undo
                            </Button>
                          </div>
                        ) : confirming === i.id ? (
                          <div className="hc-ad14-confirm" role="group" aria-label={`Remove this ${noun}`}>
                            <p className="hc-medium-semibold">Remove this {noun}?</p>
                            <p className="hc-small hc-muted">
                              {tab === 'reviews'
                                ? `It comes off ${poss(i.vendor)} profile and their rating is worked out again. The author is told why.`
                                : `It comes off ${poss(i.vendor)} profile. The vendor is told why and can add new content.`}
                            </p>
                            <div className="hc-support-actions">
                              <Button size="small" variant="destructive" onClick={() => decide(i, 'remove')}>
                                Remove
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="hc-support-actions">
                              <Button size="small" variant="secondary" onClick={() => decide(i, 'keep')}>
                                Keep
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => decide(i, 'edit')}>
                                Ask author to edit
                              </Button>
                              <Button size="small" onClick={() => setConfirming(i.id)}>
                                Remove
                              </Button>
                            </div>
                            <p className="hc-small hc-muted">Contact before booking is allowed and never flagged; only payment outside the app is.</p>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const body = () => {
    if (screenState === 'loading')
      return (
        <div className="hc-support__stack" aria-busy>
          <SkeletonCard avatar={false} label="Loading reviews" />
          <SkeletonCard avatar={false} label="Loading reviews" />
          <SkeletonCard avatar={false} label="Loading reviews" />
        </div>
      );
    if (screenState === 'error')
      return (
        <StateBlock kind="error" title="Couldn’t load reviews" body="Check your connection and try again. Nothing was lost." onAction={() => setScreenState('default')} />
      );
    if (!rows.length) return <StateBlock title="Nothing to moderate" body={tab === 'reviews' ? 'Flagged reviews show up here.' : 'Flagged profile content shows up here.'} />;
    return table;
  };

  return (
    <AdminPage active="platform" breadcrumb={useAdminCrumb('Review moderation')} title="Review moderation" subtitle="Flagged reviews and profile content">
      <ChipGroup aria-label="Review moderation view">
        <Chip selected={tab === 'reviews'} onClick={() => switchTab('reviews')}>
          Reviews · {flagged(reviews)}
        </Chip>
        <Chip selected={tab === 'profile'} onClick={() => switchTab('profile')}>
          Profile content · {flagged(profile)}
        </Chip>
      </ChipGroup>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      {body()}
    </AdminPage>
  );
}
