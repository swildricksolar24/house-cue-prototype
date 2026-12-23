import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { openRequestQuotes } from '../../prototype/requestQuotes';
import { screenPath } from '../../prototype/journeys';
import { isNewUser, useNewUser } from '../../prototype/newUser';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { homeownerPaths } from '../../shells/navPaths';
import './_find-pro-views.css';

/**
 * Review change (Find a Pro's side menu, shells/sectionMenus.tsx): Favorites (C56 ?view=favorites), the pros you've
 * starred, and Pros You've Hired (?view=hired), every pro who's done or is doing work for you. A star on either adds or
 * removes a favorite (kept for the visit). Sample pros; a new homeowner has none.
 */
type Pro = { id: string; name: string; trade: string; rating: number; reviews: number };
export const PROS: Record<string, Pro> = {
  saguaro: { id: 'saguaro', name: 'Saguaro Air Pros', trade: 'HVAC', rating: 4.6, reviews: 140 },
  copperwick: { id: 'copperwick', name: 'Copperwick Pipe Co.', trade: 'Plumbing', rating: 4.7, reviews: 189 },
  brightline: { id: 'brightline', name: 'Bright Line Electric', trade: 'Electrical', rating: 4.6, reviews: 69 },
  zephyrline: { id: 'zephyrline', name: 'Zephyrline HVAC', trade: 'HVAC', rating: 4.8, reviews: 312 },
  bluequail: { id: 'bluequail', name: 'Bluequail Air Service', trade: 'HVAC', rating: 4.6, reviews: 58 },
  // Review change: the rest of Find a Pro's search (_pro-network-views.tsx), so a pro starred there shows in Favorites
  valley: { id: 'valley', name: 'Valley Water Works', trade: 'Plumbing', rating: 4.5, reviews: 77 },
  sonoran: { id: 'sonoran', name: 'Sonoran Roof & Gutter', trade: 'Roofing', rating: 4.7, reviews: 140 },
  cactuswren: { id: 'cactuswren', name: 'Cactus Wren Pest', trade: 'Pest control', rating: 4.4, reviews: 210 },
  tumbleweed: { id: 'tumbleweed', name: 'Tumbleweed Handyman', trade: 'Handyman', rating: 4.3, reviews: 36 },
  saltriver: { id: 'saltriver', name: 'Salt River Pools', trade: 'Pool and spa', rating: 4.6, reviews: 88 },
};
/** Why each favorite is there */
const FAVORITE_NOTES: Record<string, string> = {
  saguaro: 'Quoted your AC repair: $165, the lowest of 5',
  copperwick: 'Flushed your water heater in June',
  brightline: 'Quoting your ceiling fan install',
};
export const HIRED: { pro: string; work: string; when: string; status: string; tone: StatusTone; active?: boolean }[] = [
  { pro: 'zephyrline', work: 'AC repair', when: 'Today', status: 'In progress', tone: 'info', active: true },
  { pro: 'copperwick', work: 'Water heater flushed', when: 'Jun 2026', status: 'Done', tone: 'success' },
  { pro: 'bluequail', work: 'HVAC filter replaced', when: 'Apr 2026', status: 'Done', tone: 'success' },
];

const KEY = 'hc-pro-favorites';
const signal = createSignal();
/** Changes to the favorites (the pro search's stars use them too) */
export const favoritesChanged = signal;
/** A new homeowner starts with none and keeps their own */
const favKey = () => (isNewUser('homeowner') ? `${KEY}-new` : KEY);
export const favorites = () => loadJson<string[]>('session', favKey(), isNewUser('homeowner') ? [] : ['saguaro', 'copperwick', 'brightline']);
export const setFavorite = (id: string, on: boolean) => {
  const list = favorites().filter((x) => x !== id);
  saveJson('session', favKey(), on ? [...list, id] : list);
  signal.emit();
};
/** Any pro can be a favorite, not only the ones above: a new one is added to them, kept for the visit */
const STARRED = 'hc-pros-starred';
Object.assign(PROS, loadJson<Record<string, Pro>>('session', STARRED, {}));
export type StarPro = Omit<Pro, 'id'>;
const idOf = (name: string) => Object.values(PROS).find((p) => p.name === name)?.id;
export const isStarred = (name: string) => favorites().includes(idOf(name) ?? '');
function starPro(pro: StarPro, on: boolean) {
  let id = idOf(pro.name);
  if (!id) {
    id = pro.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    PROS[id] = { ...pro, id };
    saveJson('session', STARRED, { ...loadJson<Record<string, Pro>>('session', STARRED, {}), [id]: PROS[id] });
  }
  setFavorite(id, on);
}
/** Adds or removes a favorite by name, in words (a pro's profile, in full or in a flyout) */
export function FavoriteButton({ pro }: { pro: StarPro }) {
  signal.useChanges();
  const on = isStarred(pro.name);
  return (
    <Button
      variant="secondary"
      size="small"
      leadingIcon={on ? 'star' : 'rating-hollow'}
      className={on ? 'hc-fp-star is-on' : 'hc-fp-star'}
      aria-pressed={on}
      title={on ? 'Remove from favorites' : 'Favorites are asked first when your agent gets quotes'}
      onClick={() => starPro(pro, !on)}
    >
      {on ? 'Favorite' : 'Add to Favorites'}
    </Button>
  );
}
/** A pro's full profile (C15). `extra` says where it was opened from, for its breadcrumb */
export const proPath = (name: string, extra = '') => `${screenPath('C15', 'homeowner')}?pro=${encodeURIComponent(name)}${extra}`;

function Stars({ p }: { p: Pro }) {
  return (
    <span className="hc-small hc-muted hc-fp-rating">
      <Icon name="star" size={16} /> {p.rating} ({p.reviews}) · {p.trade}
    </span>
  );
}

function Avatar({ p }: { p: Pro }) {
  const initials = p.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  return (
    <span className="hc-fp-avatar" aria-hidden>
      {initials}
    </span>
  );
}

function FavoriteToggle({ p }: { p: Pro }) {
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
      onClick={() => setFavorite(p.id, !on)}
    />
  );
}

export function FavoritesView() {
  signal.useChanges();
  const navigate = useNavigate();
  const [removed, setRemoved] = useState<Pro | null>(null);
  const list = favorites().map((id) => PROS[id]).filter(Boolean);
  // Request Quotes opens with them ticked
  const ask = (name: string) => openRequestQuotes(`from=find-pro&vendor=${encodeURIComponent(name)}`);
  return (
    <div className="hc-fp">
      {removed && (
        <Banner tone="info" title={`${removed.name} removed from favorites`}>
          <Button
            variant="secondary"
            size="small"
            onClick={() => {
              setFavorite(removed.id, true);
              setRemoved(null);
            }}
          >
            Undo
          </Button>
        </Banner>
      )}
      {list.length === 0 ? (
        <StateBlock title="No favorites yet" body="Star a pro on Find a Pro, a quote or Pros You’ve Hired to keep them here, ready to ask again." />
      ) : (
        <Card className="hc-fp-list">
          {list.map((p) => (
            <div key={p.id} className="hc-fp-row">
              <Avatar p={p} />
              <div className="hc-fp-row__text">
                <button type="button" className="hc-medium-semibold hc-fp-name hc-focus-ring" onClick={() => navigate(proPath(p.name, '&from=pros'))}>
                  {p.name}
                </button>
                <Stars p={p} />
                {FAVORITE_NOTES[p.id] && <span className="hc-small">{FAVORITE_NOTES[p.id]}</span>}
              </div>
              <div className="hc-fp-row__actions">
                <Button variant="secondary" size="small" onClick={() => ask(p.name)}>
                  Ask for a Quote
                </Button>
                <Button
                  variant="tertiary"
                  size="small"
                  icon="star"
                  className="hc-fp-fav is-on"
                  aria-label={`Remove ${p.name} from favorites`}
                  title="Remove from favorites"
                  onClick={() => {
                    setFavorite(p.id, false);
                    setRemoved(p);
                  }}
                />
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

export function HiredView() {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const navigate = useNavigate();
  const list = fresh ? [] : HIRED;
  return (
    <div className="hc-fp">
      {list.length === 0 ? (
        <StateBlock title="No pros hired yet" body="Pros who do work for you show up here, with what they did, so you can hire them again." />
      ) : (
        <Card className="hc-fp-list">
          {list.map((h) => {
            const p = PROS[h.pro];
            return (
              <div key={h.pro} className="hc-fp-row">
                <Avatar p={p} />
                <div className="hc-fp-row__text">
                  <span className="hc-medium-semibold">{p.name}</span>
                  <Stars p={p} />
                  <span className="hc-small">
                    {h.work} · {h.when}
                  </span>
                </div>
                <div className="hc-fp-row__actions">
                  <StatusPill label={h.status} tone={h.tone} />
                  {h.active ? (
                    <Button variant="secondary" size="small" onClick={() => navigate(`${homeownerPaths.messages}?from=find-pro`)}>
                      Message
                    </Button>
                  ) : (
                    <Button variant="secondary" size="small" onClick={() => openRequestQuotes(`from=find-pro&vendor=${encodeURIComponent(p.name)}`)}>
                      Hire Again
                    </Button>
                  )}
                  <FavoriteToggle p={p} />
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
