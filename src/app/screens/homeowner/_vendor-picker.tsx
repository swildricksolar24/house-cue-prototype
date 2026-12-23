import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { listJoin, plural } from '../../format';
import { favorites, PROS } from './_find-pro-views';
import { prosForWork } from './_finding-pros';
import { useKindChips } from './_kind-chips';
import { categoryOf, knownVendors } from './_known-vendors';
import { DIRECTORY } from './_pro-network-views';
import { proDetails } from './_project-data';
import { KIND_SERVICES, OTHER_KIND as OTHER, WORK_KINDS } from './_work-kinds';
import './_task-link-picker.css';
import './_vendor-picker.css';

/**
 * Review change: Search Vendors, on Request Quotes' Who Gets It: a drop-down of every vendor in your area, found by any of
 * their details (name, kind of work, what they do, city, languages), narrowed by kinds of work (one or more), distance from your home and
 * rating, and by the things that settle it (licensed and insured, in network, 24/7, worked with you, favorites), and
 * sorted. Best Match puts the ones you know first and counts what you put under What Matters Most. Pick as many as you like.
 */
export type VendorInfo = {
  name: string;
  /** Request Quotes' kind of work ('Other' when none fits) */
  kind: string;
  services: string;
  city: string;
  miles: number;
  rating: number;
  reviews: number;
  licensed: boolean;
  inNetwork: boolean;
  emergency: boolean;
  /** 1 to 3 ($ to $$$) */
  price: number;
  fast: boolean;
  replies: string;
  languages: string;
  favorite: boolean;
  worked: boolean;
};

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Miles from the sample home (central Phoenix) to each city, before a little spread per vendor */
const CITY_MILES: Record<string, number> = { Phoenix: 2, Glendale: 7, Scottsdale: 10, Tempe: 10, Mesa: 17, Gilbert: 21, Chandler: 22, Tucson: 112 };

/** Every vendor on HouseCue near the home, each once: the ones you know, Find a Pro's, and those who do each kind of work */
export function vendorDirectory(fresh: boolean): VendorInfo[] {
  const favs = new Set(fresh ? [] : favorites().map((id) => PROS[id]?.name));
  const known = knownVendors(fresh);
  const kinds = new Map<string, string>();
  const add = (name: string, kind: string) => !kinds.has(name) && kinds.set(name, kind);
  for (const k of known) add(k.name, categoryOf(k.trade) || OTHER);
  for (const p of DIRECTORY) add(p.name, categoryOf(p.trade) || OTHER);
  for (const c of WORK_KINDS) {
    const { outreach, morePros } = prosForWork('', null, c);
    for (const o of [...outreach, ...morePros]) add(o.name, c);
  }
  return [...kinds].map(([name, found]) => factsOf(name, found, favs.has(name), known.some((k) => k.name === name && k.note === 'Worked with you')));
}

/** One vendor's facts, whether or not they're in the directory (a quote's page: Who Was Asked and the pro's profile) */
export const vendorFacts = (name: string, trade: string, fresh: boolean): VendorInfo => {
  const known = knownVendors(fresh);
  return factsOf(name, categoryOf(trade) || trade, !fresh && favorites().some((id) => PROS[id]?.name === name), known.some((k) => k.name === name && k.note === 'Worked with you'));
};
/** The vendors your agent would ask next: this kind of work, best for what matters most, none asked already */
export const bestVendors = (fresh: boolean, kinds: string[], top: string[], exclude: string[], n: number): VendorInfo[] =>
  vendorDirectory(fresh)
    .filter((x) => (!kinds.length || kinds.includes(x.kind)) && !exclude.includes(x.name))
    .sort((a, b) => score(b, top) - score(a, top))
    .slice(0, n);

function factsOf(name: string, found: string, favorite: boolean, worked: boolean): VendorInfo {
    const kind = found === 'Heating and cooling' ? 'HVAC' : [...WORK_KINDS, OTHER].includes(found) ? found : OTHER;
    const p = proDetails(name);
    const listed = DIRECTORY.find((x) => x.name === name);
    const h = hash(name);
    const city = listed?.area ?? p.city;
    return {
      name,
      kind,
      services: listed?.services ?? KIND_SERVICES[kind] ?? p.trade,
      city,
      miles: Math.round(((CITY_MILES[city] ?? 15) + (h % 50) / 10) * 10) / 10,
      rating: p.rating ?? 4.5,
      reviews: p.reviews ?? 0,
      licensed: listed ? listed.licensed && p.trust.insurance : p.trust.license && p.trust.insurance,
      inNetwork: listed ? listed.network === 'In network' : p.inNetwork,
      emergency: listed?.emergency ?? (/24\/7/.test(name) || h % 3 === 0),
      price: listed ? listed.price.length : 1 + (h % 3),
      fast: p.tier === 'Preferred',
      replies: p.replies,
      languages: listed?.languages ?? 'English',
      favorite,
      worked,
    };
}

type Sort = 'best' | 'near' | 'rating' | 'price';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'best', label: 'Best Match' },
  { value: 'near', label: 'Nearest First' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'price', label: 'Lowest Price Range' },
];
const DISTANCES = [
  { value: 'any', label: 'Any' },
  { value: '5', label: 'Within 5 Miles' },
  { value: '10', label: 'Within 10 Miles' },
  { value: '25', label: 'Within 25 Miles' },
];
const RATINGS = [
  { value: 'any', label: 'Any' },
  { value: '4.5', label: '4.5 and Up' },
  { value: '4.7', label: '4.7 and Up' },
  { value: '4.8', label: '4.8 and Up' },
];
const MUSTS: { id: string; label: string; test: (x: VendorInfo) => boolean }[] = [
  { id: 'licensed', label: 'Licensed and Insured', test: (x) => x.licensed },
  { id: 'network', label: 'In Network', test: (x) => x.inNetwork },
  { id: 'fast', label: 'Replies Within an Hour', test: (x) => x.fast },
  { id: 'emergency', label: '24/7 Emergencies', test: (x) => x.emergency },
  { id: 'worked', label: 'Worked With You', test: (x) => x.worked },
  { id: 'favorite', label: 'Favorites', test: (x) => x.favorite },
];

/** Known to you, well rated and close, with extra for what you put first under What Matters Most */
const score = (x: VendorInfo, top: string[]) => {
  const weight = (f: string) => (top.includes(f) ? ([3, 2, 1][top.indexOf(f)] ?? 0.5) : 0);
  return (
    (x.favorite ? 3 : 0) +
    (x.worked ? 2 : 0) +
    (x.rating - 4) * (4 + 2 * weight('Reviews and Experience') + 2 * weight('Quality of Work')) -
    Math.min(x.miles, 40) / 10 +
    (3 - x.price) * weight('Price') +
    (x.fast ? weight('Responsiveness') + weight('Timeline') : 0) +
    (x.licensed ? 1 + weight('Licensed and Insured') : 0)
  );
};

export function VendorPicker({ fresh, kinds, top, ticked, exclude = [], onToggle }: { fresh: boolean; /** Already asked: not listed */ exclude?: string[]; /** The request's kinds of work: what it shows first */ kinds: string[]; /** What Matters Most, in order */ top: string[]; ticked: string[]; onToggle: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Review change: one or more kinds of work (was one, in a drop-down). null = the request's own kinds; none = all kinds
  const [picks, setPicks] = useState<string[] | null>(null);
  const on = picks ?? kinds;
  const kindChips = useKindChips(WORK_KINDS, on, false);
  const [miles, setMiles] = useState('');
  const [rating, setRating] = useState('');
  const [sort, setSort] = useState<Sort>('best');
  const [musts, setMusts] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const everyone = useMemo(() => vendorDirectory(fresh), [fresh, open]);
  const all = everyone.filter((x) => !exclude.includes(x.name));

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => box.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus({ preventScroll: true }), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter((x) => {
    const text = `${x.name} ${x.kind} ${x.services} ${x.city} ${x.languages} ${x.rating} ${x.licensed ? 'licensed insured' : ''} ${x.inNetwork ? 'in network' : ''} ${x.emergency ? '24/7 emergency emergencies' : ''} ${x.favorite ? 'favorite' : ''} ${x.worked ? 'worked with you hired' : ''}`.toLowerCase();
    return words.every((w) => text.includes(w)) && (!miles || x.miles <= Number(miles)) && (!rating || x.rating >= Number(rating)) && MUSTS.every((m) => !musts.includes(m.id) || m.test(x));
  });
  const inKind = (x: VendorInfo) => !on.length || on.includes(x.kind);
  const by: Record<Sort, (a: VendorInfo, b: VendorInfo) => number> = {
    best: (a, b) => score(b, top) - score(a, top),
    near: (a, b) => a.miles - b.miles,
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
    price: (a, b) => a.price - b.price || b.rating - a.rating,
  };
  const list = found.filter(inKind).sort(by[sort]);
  const elsewhere = found.length - list.length;
  const filtered = !!(query || miles || rating || musts.length || picks);
  const clear = () => (setPicks(null), setQuery(''), setMiles(''), setRating(''), setMusts([]));
  const close = () => (setOpen(false), box.current?.querySelector<HTMLElement>('.hc-vpick__open')?.focus());

  return (
    <div
      ref={box}
      className="hc-tlink-picker hc-tlink-picker--inline"
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === 'Escape') (e.stopPropagation(), close());
        // Enter in the search doesn't send the request
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault();
      }}
    >
      <Button variant="secondary" size="small" leadingIcon="search" className="hc-vpick__open" aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined} onClick={() => setOpen(!open)}>
        Search Vendors
      </Button>
      {open && (
        <div id={`${id}-panel`} className="hc-tlink-picker__panel" role="group" aria-label="Search vendors">
          <Input type="search" label="Search vendors" hideLabel placeholder="Name, service, city, language…" value={query} onValueChange={setQuery} />
          <div className="hc-task-field">
            <span className="hc-input__label">Kind of Work They Do</span>
            <ChipGroup role="group" aria-label="Kind of work they do, one or more" className="hc-task-chips">
              <Chip size="small" aria-pressed={!on.length} selected={!on.length} onClick={() => setPicks([])}>
                All
              </Chip>
              {kindChips.shown.map((k) => (
                <Chip key={k} size="small" aria-pressed={on.includes(k)} selected={on.includes(k)} className="hc-task-chip-lead" onClick={() => (kindChips.keep(k), setPicks(on.includes(k) ? on.filter((x) => x !== k) : [...on, k]))}>
                  {on.includes(k) && <Icon name="check" size={16} />}
                  {k}
                </Chip>
              ))}
              {kindChips.more}
            </ChipGroup>
          </div>
          <div className="hc-vpick__filters">
            <Select label="Distance" placeholder="" value={miles || 'any'} options={DISTANCES} onValueChange={(x) => setMiles(x === 'any' ? '' : x)} />
            <Select label="Rating" placeholder="" value={rating || 'any'} options={RATINGS} onValueChange={(x) => setRating(x === 'any' ? '' : x)} />
            <Select label="Sort By" placeholder="" value={sort} options={SORTS} onValueChange={(x) => setSort(x as Sort)} />
          </div>
          <ChipGroup role="group" aria-label="Must have" className="hc-task-chips hc-vpick__musts">
            {MUSTS.filter((m) => !fresh || (m.id !== 'worked' && m.id !== 'favorite')).map((m) => (
              <Chip key={m.id} size="small" aria-pressed={musts.includes(m.id)} selected={musts.includes(m.id)} onClick={() => setMusts(musts.includes(m.id) ? musts.filter((x) => x !== m.id) : [...musts, m.id])}>
                {m.label}
              </Chip>
            ))}
          </ChipGroup>
          <p className="hc-small hc-muted hc-vpick__count" aria-live="polite">
            {plural(list.length, 'vendor')}
            {sort === 'best' && list.length > 1 && (top.length ? ` · best for ${listJoin(top.slice(0, 3).map((t) => t.toLowerCase()))} first` : fresh ? ' · well rated and close first' : ' · ones you know, well rated and close first')}
            {filtered && (
              <Button variant="link" size="small" onClick={clear}>
                Clear
              </Button>
            )}
          </p>
          <div className="hc-tlink-picker__list hc-vpick__list">
            {list.map((x) => {
              const picked = ticked.includes(x.name);
              return (
                <button key={x.name} type="button" className={`hc-tlink-picker__option hc-focus-ring${picked ? ' is-on' : ''}`} aria-pressed={picked} onClick={() => onToggle(x.name)}>
                  <span className="hc-tlink-picker__text">
                    <span className="hc-vpick__name">
                      <span className="hc-medium-semibold">{x.name}</span>
                      {x.favorite && <span className="hc-small hc-vpick__tag">Favorite</span>}
                      {x.worked && <span className="hc-small hc-vpick__tag">Worked with you</span>}
                    </span>
                    <span className="hc-small hc-vpick__facts">
                      <Icon name="star" size={16} /> {x.rating.toFixed(1)} ({x.reviews}) · {x.miles} mi, {x.city} · {'$'.repeat(x.price)}
                    </span>
                    <span className="hc-small hc-muted">
                      {x.kind === OTHER ? x.services : `${x.kind}: ${x.services}`}
                    </span>
                    <span className="hc-small hc-muted">{[x.licensed ? 'Licensed and insured' : 'License or insurance not checked', x.replies, x.emergency && '24/7'].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="hc-tlink-picker__tick" aria-hidden>
                    {picked && <Icon name="check" size={16} />}
                  </span>
                </button>
              );
            })}
            {!list.length && <p className="hc-small hc-muted hc-tlink-picker__empty">No vendors match.</p>}
            {elsewhere > 0 && (query || !list.length) && (
              <Button variant="link" size="small" className="hc-rq-more" onClick={() => setPicks([])}>
                {`See ${elsewhere} in Other Kinds of Work`}
              </Button>
            )}
          </div>
          <div className="hc-tlink-picker__foot">
            <span className="hc-small hc-muted">{ticked.length ? `${ticked.length} picked` : 'Pick as many as you like'}</span>
            <Button variant="tertiary" size="small" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
