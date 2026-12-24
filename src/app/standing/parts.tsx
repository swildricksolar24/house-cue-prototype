import { placeText, type Place } from './rank';
import { INTEREST_LABEL, type InterestLevel } from './interest';
import './standing.css';

/** "1st of 4", green when it's the best */
export function PlaceTag({ place }: { place: Place }) {
  return <span className={`hc-small-bold hc-place${place.at === 1 && !place.same ? ' hc-place--top' : ''}`}>{placeText(place)}</span>;
}

/** Three bars, filled by how interested they look, and the word for it (never colour alone) */
export function InterestMeter({ level }: { level: InterestLevel }) {
  return (
    <span className={`hc-interest hc-interest--${level}`}>
      <span className="hc-interest__bars" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= level ? 'is-on' : undefined} />
        ))}
      </span>
      <span className="hc-small-bold">{INTEREST_LABEL[level]}</span>
    </span>
  );
}
