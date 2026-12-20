import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { homeownerPaths } from '../../shells/navPaths';
import './_find-pro-views.css';

/**
 * Review change (Find a Pro's side menu, shells/sectionMenus.tsx): Favorites (C56 ?view=favorites), the pros you've
 * starred, and Pros You've Hired (?view=hired), every pro who's done or is doing work for you. A star on either adds or
 * removes a favorite (kept for the visit). Sample pros; a new homeowner has none.
 */
type Pro = { id: string; name: string; trade: string; rating: number; reviews: number };
const PROS: Record<string, Pro> = {
  saguaro: { id: 'saguaro', name: 'Saguaro Air Pros', trade: 'HVAC', rating: 4.9, reviews: 212 },
  copperwick: { id: 'copperwick', name: 'Copperwick Pipe Co.', trade: 'Plumbing', rating: 4.8, reviews: 164 },
  brightline: { id: 'brightline', name: 'Bright Line Electric', trade: 'Electrical', rating: 4.7, reviews: 93 },
  zephyrline: { id: 'zephyrline', name: 'Zephyrline HVAC', trade: 'HVAC', rating: 4.8, reviews: 301 },
  bluequail: { id: 'bluequail', name: 'Bluequail Air Service', trade: 'HVAC', rating: 4.6, reviews: 58 },
};
/** Why each favorite is there */
const FAVORITE_NOTES: Record<string, string> = {
  saguaro: 'Quoted your AC repair: $165, the lowest of 5',
  copperwick: 'Flushed your water heater in June',
  brightline: 'Quoting your ceiling fan install',
};
const HIRED: { pro: string; work: string; when: string; status: string; tone: StatusTone; active?: boolean }[] = [
  { pro: 'zephyrline', work: 'AC repair', when: 'Today', status: 'In progress', tone: 'info', active: true },
  { pro: 'copperwick', work: 'Water heater flushed', when: 'Jun 2026', status: 'Done', tone: 'success' },
  { pro: 'bluequail', work: 'HVAC filter replaced', when: 'Apr 2026', status: 'Done', tone: 'success' },
];

const KEY = 'hc-pro-favorites';
const signal = createSignal();
const favorites = () => loadJson<string[]>('session', KEY, ['saguaro', 'copperwick', 'brightline']);
const setFavorite = (id: string, on: boolean) => {
  const list = favorites().filter((x) => x !== id);
  saveJson('session', KEY, on ? [...list, id] : list);
  signal.emit();
};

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
  const fresh = useNewUser() === 'homeowner';
  const navigate = useNavigate();
  const [removed, setRemoved] = useState<Pro | null>(null);
  const list = fresh ? [] : favorites().map((id) => PROS[id]).filter(Boolean);
  const ask = () => navigate(`${screenPath('C13', 'homeowner')}?from=find-pro`);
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
        <StateBlock title="No favorites yet" body="Star a pro on a quote or on Pros You’ve Hired to keep them here, ready to ask again." />
      ) : (
        <Card className="hc-fp-list">
          {list.map((p) => (
            <div key={p.id} className="hc-fp-row">
              <Avatar p={p} />
              <div className="hc-fp-row__text">
                <span className="hc-medium-semibold">{p.name}</span>
                <Stars p={p} />
                {FAVORITE_NOTES[p.id] && <span className="hc-small">{FAVORITE_NOTES[p.id]}</span>}
              </div>
              <div className="hc-fp-row__actions">
                <Button variant="secondary" size="small" onClick={ask}>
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
                    <Button variant="secondary" size="small" onClick={() => navigate(`${screenPath('C13', 'homeowner')}?from=find-pro`)}>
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
