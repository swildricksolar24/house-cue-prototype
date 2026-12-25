import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable, TableAddButton } from '../../../components/DataTable/DataTable';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import type { SectionNavConfig } from '../../../components/SectionNav/SectionNav';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { draftOf, readReviews, reviewsChanged, saveReview, type Review } from '../../feedback/feedback';
import { ReviewDialog } from '../../feedback/ReviewForm';
import { screenPath } from '../../prototype/journeys';
import { openRequestQuotes } from '../../prototype/requestQuotes';
import { openProChat } from '../../messages/dockStore';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { FormDialog } from '../../shells/EditDialog';
import { favorites, setFavorite, favoritesChanged, FavoritesView, HIRED, HiredView, proPath, PROS } from './_find-pro-views';
import { proDetails } from './_project-data';
import { PageTabs } from './_page-tabs';
import './C79-portfolio-dashboard.css';
import './_find-pro-views.css';

/**
 * Review change: the side menu's Your Pro Network pages on C56 (?view=): Find a Pro (search), a search of every pro in
 * your area by any of their details (name, service, trade, area, rating, licensed and insured, network, 24/7
 * emergencies, languages, warranty, price); My Complaints (the complaints you've filed, with where each stands; File a
 * Complaint adds one); My Reviews (the reviews you've left; Edit changes one). Sample pros (invented, Phoenix and
 * Tucson); a new homeowner has no complaints or reviews. Kept for the visit.
 */
type DirPro = {
  id: string;
  name: string;
  trade: string;
  services: string;
  area: string;
  rating: number;
  reviews: number;
  licensed: boolean;
  network: 'In network' | 'Out of network';
  emergency: boolean;
  languages: string;
  warranty: string;
  price: '$' | '$$' | '$$$';
  years: number;
};
export const DIRECTORY: DirPro[] = [
  { id: 'saguaro', name: 'Saguaro Air Pros', trade: 'HVAC', services: 'AC repair, heat pumps, duct cleaning', area: 'Glendale', rating: 4.6, reviews: 140, licensed: true, network: 'In network', emergency: true, languages: 'English, Spanish', warranty: '1-year labor', price: '$$', years: 14 },
  { id: 'zephyrline', name: 'Zephyrline HVAC', trade: 'HVAC', services: 'AC repair, furnace tune-ups, installs', area: 'Phoenix', rating: 4.8, reviews: 312, licensed: true, network: 'In network', emergency: true, languages: 'English', warranty: '90-day labor', price: '$$', years: 21 },
  { id: 'copperwick', name: 'Copperwick Pipe Co.', trade: 'Plumbing', services: 'Water heaters, leaks, disposals, softeners', area: 'Phoenix', rating: 4.7, reviews: 189, licensed: true, network: 'In network', emergency: true, languages: 'English, Spanish', warranty: '1-year labor', price: '$$', years: 9 },
  { id: 'brightline', name: 'Bright Line Electric', trade: 'Electrical', services: 'Panels, fans, lighting, EV chargers', area: 'Tempe', rating: 4.6, reviews: 69, licensed: true, network: 'In network', emergency: false, languages: 'English', warranty: '2-year labor', price: '$$$', years: 12 },
  { id: 'bluequail', name: 'Bluequail Air Service', trade: 'HVAC', services: 'Filters, tune-ups, small repairs', area: 'Mesa', rating: 4.6, reviews: 58, licensed: true, network: 'Out of network', emergency: false, languages: 'English', warranty: '30-day labor', price: '$', years: 4 },
  { id: 'valley', name: 'Valley Water Works', trade: 'Plumbing', services: 'Water heater flush, drains, repiping', area: 'Scottsdale', rating: 4.5, reviews: 77, licensed: true, network: 'In network', emergency: true, languages: 'English', warranty: '6-month labor', price: '$$', years: 7 },
  { id: 'sonoran', name: 'Sonoran Roof & Gutter', trade: 'Roofing', services: 'Tile and foam roofs, gutters, leaks', area: 'Tucson', rating: 4.7, reviews: 140, licensed: true, network: 'In network', emergency: false, languages: 'English, Spanish', warranty: '5-year workmanship', price: '$$$', years: 18 },
  { id: 'cactuswren', name: 'Cactus Wren Pest', trade: 'Pest control', services: 'Scorpions, termites, quarterly service', area: 'Chandler', rating: 4.4, reviews: 210, licensed: true, network: 'Out of network', emergency: false, languages: 'English, Spanish', warranty: 'Free re-treatment', price: '$', years: 11 },
  { id: 'tumbleweed', name: 'Tumbleweed Handyman', trade: 'Handyman', services: 'Doors, drywall, fixtures, small jobs', area: 'Phoenix', rating: 4.3, reviews: 36, licensed: false, network: 'Out of network', emergency: false, languages: 'English', warranty: 'None', price: '$', years: 3 },
  { id: 'saltriver', name: 'Salt River Pools', trade: 'Pool and spa', services: 'Pumps, filters, weekly cleaning', area: 'Gilbert', rating: 4.6, reviews: 88, licensed: true, network: 'In network', emergency: false, languages: 'English, Spanish', warranty: '1-year parts', price: '$$', years: 8 },
];
/** One from Find a Pro, else a pro you starred somewhere else (their profile) */
const byId = (id: string): DirPro | undefined => {
  const p = PROS[id];
  return DIRECTORY.find((x) => x.id === id) ?? (p && { ...p, services: p.trade, area: proDetails(p.name).city, licensed: true, network: 'In network', emergency: false, languages: 'English', warranty: 'None', price: '$$', years: 5 });
};
/** A review's pro: by directory id, or by name when it was left on a project */
const reviewed = (r: Review) => DIRECTORY.find((p) => p.id === r.pro || p.name === r.pro);
const reviewedName = (r: Review) => reviewed(r)?.name ?? r.pro;
/** The details that have no column of their own (they still filter, from the Filter menu) */
const details = (p: DirPro) =>
  [p.licensed ? 'Licensed and insured' : 'Not licensed', p.emergency && '24/7 emergencies', p.languages, p.warranty === 'None' ? 'No warranty' : `${p.warranty} warranty`, p.price, `${p.years} years`].filter(Boolean).join(' · ');
const yesNo = (b: boolean) => (b ? 'Yes' : 'No');

export function Stars({ n }: { n: number }) {
  return (
    <span className="hc-pn-stars" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={i <= n ? 'star' : 'rating-hollow'} size={16} />
      ))}
    </span>
  );
}

function FavStar({ p }: { p: DirPro }) {
  const on = favorites().includes(p.id);
  return (
    <Button
      variant="tertiary"
      size="small"
      icon={on ? 'star' : 'rating-hollow'}
      className={on ? 'hc-fp-fav is-on' : 'hc-fp-fav'}
      aria-pressed={on}
      aria-label={on ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`}
      title={on ? 'Remove from favorites' : 'Add to favorites'}
      onClick={(e) => {
        e.stopPropagation();
        setFavorite(p.id, !on);
      }}
    />
  );
}

/* ---------------- Find a Pro (search) ---------------- */

export function ProSearchView() {
  favoritesChanged.useChanges();
  const { device } = usePrototype();
  const navigate = useNavigate();
  const mobile = device === 'mobile';
  const profile = (p: DirPro) => navigate(proPath(p.name, '&from=find'));
  // Request Quotes opens with them ticked
  const ask = (name: string) => openRequestQuotes(`vendor=${encodeURIComponent(name)}`);
  const actions = (p: DirPro) => (
    <span className="hc-pn-actions">
      <Button
        variant="secondary"
        size="small"
        onClick={(e) => {
          e.stopPropagation();
          ask(p.name);
        }}
      >
        Ask for a Quote
      </Button>
      <FavStar p={p} />
    </span>
  );
  return (
    <DataTable<DirPro>
      id="pro-search"
      label="pros"
      compactTools={mobile}
      layout={mobile ? 'list' : 'table'}
      rows={DIRECTORY}
      rowKey={(p) => p.id}
      onRowClick={profile}
      searchText={(p) => [p.name, p.trade, p.services, p.area, p.languages, p.warranty].join(' ')}
      // Review change: Recommend a Pro (C90) is a button here, on the tools line (was a menu item)
      actions={
        mobile ? (
          <Button variant="secondary" icon="megaphone" aria-label="Recommend a Pro" title="Recommend a Pro" onClick={() => navigate(screenPath('C90'))} />
        ) : (
          <Button variant="secondary" icon="megaphone" onClick={() => navigate(screenPath('C90'))}>
            Recommend a Pro
          </Button>
        )
      }
      renderList={(rows) => (
        <Card className="hc-fp-list">
          {rows.map((p) => (
            <div key={p.id} className="hc-fp-row hc-pn-row" onClick={() => profile(p)}>
              <div className="hc-fp-row__text">
                <span className="hc-medium-semibold">{p.name}</span>
                <span className="hc-small hc-muted hc-fp-rating">
                  <Icon name="star" size={16} /> {p.rating} ({p.reviews}) · {p.trade} · {p.area}
                </span>
                <span className="hc-small">{p.services}</span>
                <span className="hc-small hc-muted">
                  {p.network} · {details(p)}
                </span>
              </div>
              <div className="hc-fp-row__actions">{actions(p)}</div>
            </div>
          ))}
        </Card>
      )}
      columns={[
        {
          key: 'name',
          label: 'Pro',
          rowHeader: true,
          className: 'hc-pn-col-pro',
          value: (p) => p.name,
          render: (p) => (
            <span className="hc-pn-name">
              <span className="hc-medium-semibold">{p.name}</span>
              <span className="hc-small">{p.services}</span>
              <span className="hc-small hc-muted">{details(p)}</span>
            </span>
          ),
        },
        { key: 'trade', label: 'Trade', filter: true, value: (p) => p.trade, render: (p) => p.trade },
        { key: 'area', label: 'Area', filter: true, value: (p) => p.area, render: (p) => p.area },
        {
          key: 'rating',
          label: 'Rating',
          filter: true,
          value: (p) => p.rating,
          ranges: [
            { label: '4.8 and up', test: (p) => p.rating >= 4.8 },
            { label: '4.5 and up', test: (p) => p.rating >= 4.5 },
            { label: 'Under 4.5', test: (p) => p.rating < 4.5 },
          ],
          render: (p) => (
            <span className="hc-fp-rating">
              <Icon name="star" size={16} /> {p.rating} <span className="hc-muted">({p.reviews})</span>
            </span>
          ),
        },
        { key: 'licensed', label: 'Licensed and Insured', hidden: true, filter: true, value: (p) => yesNo(p.licensed), render: (p) => yesNo(p.licensed) },
        { key: 'network', label: 'Network', filter: true, value: (p) => p.network, render: (p) => <StatusPill label={p.network} tone={p.network === 'In network' ? 'success' : 'neutral'} /> },
        { key: 'emergency', label: '24/7 Emergencies', hidden: true, filter: true, value: (p) => yesNo(p.emergency), render: (p) => yesNo(p.emergency) },
        { key: 'languages', label: 'Languages', hidden: true, filter: true, value: (p) => p.languages, render: (p) => p.languages },
        { key: 'warranty', label: 'Warranty', hidden: true, value: (p) => p.warranty, render: (p) => p.warranty },
        { key: 'price', label: 'Price', hidden: true, filter: true, value: (p) => p.price, sortValue: (p) => p.price.length, render: (p) => p.price },
        { key: 'years', label: 'Years in Business', hidden: true, value: (p) => p.years, render: (p) => p.years },
        { key: 'actions', label: 'Actions', sortable: false, fixed: true, render: actions },
      ]}
    />
  );
}

/* ---------------- My Complaints ---------------- */

type Complaint = { id: string; pro: string; about: string; what: string; filed: string; status: 'Open' | 'In review' | 'Resolved' | 'Closed'; outcome: string };
const COMPLAINTS: Complaint[] = [
  { id: 'CP-2087', pro: 'valley', about: 'Water heater flush', what: 'Charged $40 more than the quote without asking first.', filed: 'Nov 10, 2026', status: 'In review', outcome: 'Support asked Valley Water Works for the invoice' },
  { id: 'CP-1964', pro: 'cactuswren', about: 'Quarterly pest service', what: 'Missed the scheduled visit and didn’t call.', filed: 'Oct 3, 2026', status: 'Resolved', outcome: 'Apology and a $25 credit' },
  { id: 'CP-1712', pro: 'bluequail', about: 'HVAC filter replaced', what: 'Put in the wrong size filter.', filed: 'Apr 22, 2026', status: 'Closed', outcome: 'They came back and fixed it the next day' },
];
const TONE: Record<Complaint['status'], StatusTone> = { Open: 'warning', 'In review': 'info', Resolved: 'success', Closed: 'neutral' };
const CKEY = 'hc-pro-complaints';
const changes = createSignal();

export function ComplaintsView() {
  changes.useChanges();
  const { device } = usePrototype();
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const mobile = device === 'mobile';
  const [filing, setFiling] = useState(false);
  const rows = loadJson<Complaint[]>('session', CKEY, fresh ? [] : COMPLAINTS);
  const openCase = () => navigate(screenPath('C31'));
  const file = <TableAddButton label="File a Complaint" compact={mobile} onClick={() => setFiling(true)} />;
  return (
    <>
      {rows.length === 0 ? (
        <>
          <StateBlock title="No complaints" body="If a pro doesn’t do what they agreed, file a complaint here. Support looks into each one and you can follow it here." />
          <div>{file}</div>
        </>
      ) : (
        <DataTable<Complaint>
          id="pro-complaints"
          label="complaints"
          compactTools={mobile}
          layout={mobile ? 'list' : 'table'}
          rows={rows}
          rowKey={(c) => c.id}
          onRowClick={openCase}
          searchText={(c) => [c.id, byId(c.pro)?.name, c.about, c.what, c.outcome].join(' ')}
          actions={file}
          renderList={(list) => (
            <Card className="hc-fp-list">
              {list.map((c) => (
                <div key={c.id} className="hc-fp-row hc-pn-row" onClick={openCase}>
                  <div className="hc-fp-row__text">
                    <span className="hc-medium-semibold">{byId(c.pro)?.name}</span>
                    <span className="hc-small">
                      {c.about} · Filed {c.filed}
                    </span>
                    <span className="hc-small hc-muted">{c.what}</span>
                    <span className="hc-small">{c.outcome}</span>
                  </div>
                  <div className="hc-fp-row__actions">
                    <StatusPill label={c.status} tone={TONE[c.status]} />
                  </div>
                </div>
              ))}
            </Card>
          )}
          columns={[
            { key: 'id', label: 'Complaint #', value: (c) => c.id, render: (c) => c.id },
            { key: 'pro', label: 'Pro', rowHeader: true, filter: true, value: (c) => byId(c.pro)?.name, render: (c) => <span className="hc-medium-semibold">{byId(c.pro)?.name}</span> },
            { key: 'about', label: 'Job', value: (c) => c.about, render: (c) => c.about },
            { key: 'what', label: 'What Happened', value: (c) => c.what, render: (c) => c.what },
            { key: 'filed', label: 'Filed', value: (c) => Date.parse(c.filed), render: (c) => c.filed },
            { key: 'status', label: 'Status', filter: true, value: (c) => c.status, render: (c) => <StatusPill label={c.status} tone={TONE[c.status]} /> },
            { key: 'outcome', label: 'Outcome', value: (c) => c.outcome, render: (c) => c.outcome },
          ]}
        />
      )}
      {filing && (
        <FormDialog
          title="File a Complaint"
          description="Support reads every complaint and contacts the pro. You can follow it here."
          fields={[
            { key: 'pro', label: 'Pro', field: { kind: 'select', options: DIRECTORY.map((p) => p.name) } },
            { key: 'about', label: 'Job', field: { kind: 'text', placeholder: 'e.g. AC repair' } },
            { key: 'what', label: 'What Happened', field: { kind: 'text' } },
          ]}
          values={{}}
          submitLabel="File Complaint"
          onSave={(v) => {
            const pro = DIRECTORY.find((p) => p.name === v.pro)?.id ?? 'valley';
            const next: Complaint = { id: `CP-${2100 + rows.length}`, pro, about: v.about, what: v.what, filed: 'Nov 18, 2026', status: 'Open', outcome: 'Support will reply within 1 business day' };
            saveJson('session', CKEY, [next, ...rows]);
            changes.emit();
            setFiling(false);
          }}
          onCancel={() => setFiling(false)}
        />
      )}
    </>
  );
}

/* ---------------- My Reviews ---------------- */

export function ReviewsView() {
  reviewsChanged.useChanges();
  const { device } = usePrototype();
  const navigate = useNavigate();
  const fresh = useNewUser() === 'homeowner';
  const mobile = device === 'mobile';
  const [editing, setEditing] = useState<Review | null>(null);
  const rows = readReviews(fresh);
  const write = <TableAddButton label="Write a Review" compact={mobile} onClick={() => navigate(screenPath('C21'))} />;
  const edit = (r: Review) => (
    <Button
      variant="secondary"
      size="small"
      onClick={(e) => {
        e.stopPropagation();
        setEditing(r);
      }}
    >
      Edit
    </Button>
  );
  return (
    <>
      {rows.length === 0 ? (
        <StateBlock title="No reviews yet" body="After a pro finishes a job, you can rate them. Your reviews show up here, and you can change them." />
      ) : (
        <DataTable<Review>
          id="pro-reviews"
          label="reviews"
          compactTools={mobile}
          layout={mobile ? 'list' : 'table'}
          rows={rows}
          rowKey={(r) => r.id}
          onRowClick={setEditing}
          searchText={(r) => [reviewedName(r), r.job, r.text].join(' ')}
          actions={write}
          renderList={(list) => (
            <Card className="hc-fp-list">
              {list.map((r) => (
                <div key={r.id} className="hc-fp-row hc-pn-row" onClick={() => setEditing(r)}>
                  <div className="hc-fp-row__text">
                    <span className="hc-medium-semibold">{reviewedName(r)}</span>
                    <span className="hc-small">
                      {r.job} · {r.left}
                      {r.private && ' · Only you see this'}
                    </span>
                    <Stars n={r.stars} />
                    <span className="hc-small hc-muted">{r.text}</span>
                  </div>
                  <div className="hc-fp-row__actions">{edit(r)}</div>
                </div>
              ))}
            </Card>
          )}
          columns={[
            { key: 'pro', label: 'Pro', rowHeader: true, filter: true, value: (r) => reviewedName(r), render: (r) => (<><span className="hc-medium-semibold">{reviewedName(r)}</span>{r.private && <span className="hc-small hc-muted"> · Only you see this</span>}</>) },
            { key: 'job', label: 'Job', value: (r) => r.job, render: (r) => r.job },
            { key: 'stars', label: 'Rating', filter: true, value: (r) => r.stars, render: (r) => <Stars n={r.stars} /> },
            { key: 'text', label: 'Review', value: (r) => r.text, render: (r) => r.text || <span className="hc-muted">—</span> },
            { key: 'left', label: 'Left On', value: (r) => Date.parse(r.left), render: (r) => r.left },
            { key: 'edit', label: 'Actions', sortable: false, render: edit },
          ]}
        />
      )}
      {editing && (
        <ReviewDialog
          title={`Edit Your Review of ${reviewedName(editing)}`}
          description={`${editing.job} · ${editing.left}`}
          initial={draftOf(editing)}
          facts={{ quote: editing.quote }}
          onlyYou={editing.private}
          submitLabel="Save"
          cancelLabel="Cancel"
          onSave={(d) => {
            saveReview({ ...editing, ...d }, fresh);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </>
  );
}

/* ---------------- My Pros ---------------- */

type MyPro = { p: DirPro; favorite: boolean; hired?: (typeof HIRED)[number]; review?: Review; complaint?: Complaint };

/** Every pro you have something with: a star, work they did or are doing, a review you left, a complaint you filed */
function useMyPros(fresh: boolean): { rows: MyPro[]; counts: Record<'favorites' | 'hired' | 'reviews' | 'complaints', number> } {
  favoritesChanged.useChanges();
  changes.useChanges();
  reviewsChanged.useChanges();
  const favs = favorites();
  const hired = fresh ? [] : HIRED;
  const reviews = readReviews(fresh);
  const complaints = loadJson<Complaint[]>('session', CKEY, fresh ? [] : COMPLAINTS);
  const ids = [...new Set([...favs, ...hired.map((h) => h.pro), ...reviews.map((r) => reviewed(r)?.id ?? r.pro), ...complaints.map((c) => c.pro)])];
  const rows = ids
    .map((id) => byId(id))
    .filter((p): p is DirPro => !!p)
    .map((p) => ({
      p,
      favorite: favs.includes(p.id),
      hired: hired.find((h) => h.pro === p.id),
      review: reviews.find((r) => reviewed(r)?.id === p.id),
      complaint: complaints.find((c) => c.pro === p.id),
    }));
  return { rows, counts: { favorites: favs.length, hired: hired.length, reviews: reviews.length, complaints: complaints.length } };
}

function AllProsTable({ rows }: { rows: MyPro[] }) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const mobile = device === 'mobile';
  const profile = (m: MyPro) => navigate(proPath(m.p.name, '&from=pros'));
  const act = (m: MyPro) => (
    <span className="hc-pn-actions">
      <Button
        variant="secondary"
        size="small"
        onClick={(e) => {
          e.stopPropagation();
          // Review change: Message opens your chat with them docked on this page (messages/ConvoDock.tsx)
          if (m.hired?.active) {
            if (!openProChat(m.p.id)) navigate(screenPath('C19'));
          } else openRequestQuotes(`vendor=${encodeURIComponent(m.p.name)}`);
        }}
      >
        {m.hired?.active ? 'Message' : m.hired ? 'Hire Again' : 'Ask for a Quote'}
      </Button>
      <FavStar p={m.p} />
    </span>
  );
  const work = (m: MyPro) => (m.hired ? `${m.hired.work} · ${m.hired.when}` : '—');
  return (
    <DataTable<MyPro>
      id="my-pros"
      label="pros"
      compactTools={mobile}
      layout={mobile ? 'list' : 'table'}
      rows={rows}
      rowKey={(m) => m.p.id}
      onRowClick={profile}
      searchText={(m) => [m.p.name, m.p.trade, m.p.area, m.hired?.work, m.review?.text, m.complaint?.about].join(' ')}
      renderList={(list) => (
        <Card className="hc-fp-list">
          {list.map((m) => (
            <div key={m.p.id} className="hc-fp-row hc-pn-row" onClick={() => profile(m)}>
              <div className="hc-fp-row__text">
                <span className="hc-medium-semibold">{m.p.name}</span>
                <span className="hc-small hc-muted">
                  {m.p.trade} · {m.p.area}
                </span>
                {m.hired && <span className="hc-small">{work(m)}</span>}
                {m.review && <Stars n={m.review.stars} />}
                {m.complaint && <StatusPill label={`Complaint · ${m.complaint.status}`} tone={TONE[m.complaint.status]} />}
              </div>
              <div className="hc-fp-row__actions">{act(m)}</div>
            </div>
          ))}
        </Card>
      )}
      columns={[
        {
          key: 'name',
          label: 'Pro',
          rowHeader: true,
          value: (m) => m.p.name,
          render: (m) => (
            <span className="hc-pn-name">
              <span className="hc-medium-semibold">{m.p.name}</span>
              <span className="hc-small hc-muted">
                {m.p.trade} · {m.p.area}
              </span>
            </span>
          ),
        },
        { key: 'trade', label: 'Trade', hidden: true, filter: true, value: (m) => m.p.trade, render: (m) => m.p.trade },
        { key: 'favorite', label: 'Favorite', hidden: true, filter: true, value: (m) => yesNo(m.favorite), render: (m) => yesNo(m.favorite) },
        {
          key: 'work',
          label: 'Work for You',
          filter: true,
          value: (m) => (m.hired ? m.hired.status : 'Not hired'),
          render: (m) =>
            m.hired ? (
              <span className="hc-pn-name">
                <span>{work(m)}</span>
                <StatusPill label={m.hired.status} tone={m.hired.tone} />
              </span>
            ) : (
              <span className="hc-muted">—</span>
            ),
        },
        { key: 'review', label: 'Your Review', filter: true, value: (m) => (m.review ? `${m.review.stars} stars` : 'No review'), sortValue: (m) => m.review?.stars ?? 0, render: (m) => (m.review ? <Stars n={m.review.stars} /> : <span className="hc-muted">—</span>) },
        {
          key: 'complaint',
          label: 'Complaint',
          filter: true,
          value: (m) => m.complaint?.status ?? 'None',
          render: (m) => (m.complaint ? <StatusPill label={m.complaint.status} tone={TONE[m.complaint.status]} /> : <span className="hc-muted">—</span>),
        },
        { key: 'actions', label: 'Actions', sortable: false, fixed: true, render: act },
      ]}
    />
  );
}

/**
 * Review change: My Pros (C56 ?view=pros), one page for every pro you have something with (it replaced the menu's Your
 * Favorites, Pros You've Hired, My Complaints and My Reviews): All Pros, one row per pro with its star, the work they
 * did, your review and any complaint, then a tab each for Favorites, Hired, Reviews and Complaints (?tab=).
 */
export function MyProsView() {
  const fresh = useNewUser() === 'homeowner';
  const { rows, counts } = useMyPros(fresh);
  return (
    <PageTabs
      label="My Pros"
      menu
      tabs={[
        {
          id: 'all',
          label: 'All Pros',
          count: rows.length,
          content: rows.length ? <AllProsTable rows={rows} /> : <StateBlock title="No pros yet" body="Pros you star, hire, review or file a complaint about show up here." />,
        },
        { id: 'favorites', label: 'Favorites', count: counts.favorites, content: <FavoritesView /> },
        { id: 'hired', label: 'Hired', count: counts.hired, content: <HiredView /> },
        { id: 'reviews', label: 'Reviews', count: counts.reviews, content: <ReviewsView /> },
        { id: 'complaints', label: 'Complaints', count: counts.complaints, content: <ComplaintsView /> },
      ]}
    />
  );
}

/** My Pros' pages, in the order of its tabs and side menu */
export const MY_PROS_PAGES: { id: 'all' | 'favorites' | 'hired' | 'reviews' | 'complaints'; label: string; icon: IconName }[] = [
  { id: 'all', label: 'All Pros', icon: 'users' },
  { id: 'favorites', label: 'Favorites', icon: 'star' },
  { id: 'hired', label: 'Hired', icon: 'checkbox-checked' },
  { id: 'reviews', label: 'Reviews', icon: 'review' },
  { id: 'complaints', label: 'Complaints', icon: 'warning' },
];

/** The page of My Pros shown (?tab=), for the title beside its menu */
export function useMyProsPage() {
  const tab = useSearchParams()[0].get('tab');
  return MY_PROS_PAGES.find((p) => p.id === tab) ?? MY_PROS_PAGES[0];
}

/**
 * Review change: My Pros' side menu (shells/SectionNav, beside the main menu on the web): its tabs, All Pros, Favorites,
 * Hired, Reviews and Complaints, with their counts (the tab row hides beside it; the phone keeps the tabs), then a line
 * and Recommend a Pro (C90 ?from=pros, which keeps this menu). `active`: the page shown, or 'recommend' on C90.
 */
export function useMyProsMenu(active: string): SectionNavConfig {
  const fresh = useNewUser() === 'homeowner';
  const { rows, counts } = useMyPros(fresh);
  const base = screenPath('C56');
  const count: Record<string, number> = { all: rows.length, ...counts };
  return {
    label: 'My Pros menu',
    title: 'My Pros',
    subtitle: 'Your Pro Network',
    icon: 'star',
    groups: [
      { items: MY_PROS_PAGES.map((p) => ({ key: p.id, label: p.label, icon: p.icon, to: `${base}?view=pros&tab=${p.id}`, count: count[p.id] || undefined, active: active === p.id })) },
      { rule: true, items: [{ key: 'recommend', label: 'Recommend a Pro', icon: 'megaphone', to: `${screenPath('C90')}?from=pros`, active: active === 'recommend' }] },
    ],
  };
}
