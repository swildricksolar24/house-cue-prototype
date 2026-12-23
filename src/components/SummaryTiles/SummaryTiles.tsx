import type { ReactNode } from 'react';
import { Button } from '../Button/Button';
import { StatTile } from '../StatTile/StatTile';
import './SummaryTiles.css';

export type SummaryTile = {
  key: string;
  label: string;
  value: ReactNode;
  /** One line on what's in it ("AC repair + 1 more") */
  meta?: ReactNode;
  /** Nothing in it: shown, but it can't be picked */
  empty?: boolean;
  /** Waiting on the person: highlighted while there's something in it */
  action?: boolean;
};

export type SummaryTilesProps = {
  /** What the tiles are about, for screen readers ("Task summary") */
  label: string;
  tiles: SummaryTile[];
  /** The picked tile's key: the list under the tiles shows only what's in it */
  selected?: string | null;
  onSelect: (key: string | null) => void;
};

/**
 * Review change (summary boxes; not in Figma yet): the row of numbers at the top of Tasks, Quotes and Projects, built on
 * HC/Stat Tile. Picking one filters the list under it; picking it again, or Show All, brings the whole list back.
 * Four across, two by two where there's less room (the phone).
 */
export function SummaryTiles({ label, tiles, selected, onSelect }: SummaryTilesProps) {
  const on = tiles.find((t) => t.key === selected);
  return (
    <div className="hc-summary">
      <div className="hc-summary__grid" role="group" aria-label={label}>
        {tiles.map((t) => (
          <button
            key={t.key}
            type="button"
            className={['hc-summary__tile', t.action && !t.empty && 'hc-summary__tile--action', t.key === selected && 'hc-summary__tile--on'].filter(Boolean).join(' ')}
            aria-pressed={t.key === selected}
            disabled={t.empty}
            onClick={() => onSelect(t.key === selected ? null : t.key)}
          >
            <StatTile label={t.label} value={t.value} meta={t.meta} />
          </button>
        ))}
      </div>
      {on && (
        <p className="hc-summary__showing hc-small" role="status">
          <span className="hc-muted">Showing: {on.label}</span>
          <Button variant="link" size="small" onClick={() => onSelect(null)}>
            Show All
          </Button>
        </p>
      )}
    </div>
  );
}
