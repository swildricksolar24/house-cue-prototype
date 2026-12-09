import { money } from '../../data/sample';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import './_spend-limit.css';

const PRESETS = [0, 150, 300, 500];
const STEP = 50;

/**
 * The agent's spending limit: big − / amount / + stepper (Figma "amount stepper") and quick-amount chips.
 * Shared by C06 (onboarding, Option A: agent intro + limit on one screen) and C07 (spend and approval rules).
 * Not a screen: the registry only picks up files named <CODE>-<slug>.tsx.
 */
export function SpendLimit({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <>
      <div className="hc-spend-amount" role="group" aria-label="Spending limit">
        <button type="button" className="hc-spend-step" aria-label="Lower limit" onClick={() => onChange(Math.max(0, value - STEP))}>
          −
        </button>
        <output className="hc-h1" aria-live="polite">
          {money(value)}
        </output>
        <button type="button" className="hc-spend-step" aria-label="Raise limit" onClick={() => onChange(value + STEP)}>
          +
        </button>
      </div>
      <ChipGroup role="radiogroup" aria-label="Quick amounts">
        {PRESETS.map((p) => (
          <Chip
            key={p}
            role="radio"
            aria-checked={value === p}
            selected={value === p}
            onClick={() => onChange(p)}
          >
            {money(p)}
          </Chip>
        ))}
      </ChipGroup>
    </>
  );
}

/**
 * Review change: the spending limit as one card (C06 step 3 and C07 spend rules): the amount and its − / + (no tint
 * panel), the quick amounts as an even row, a line that says what the amount means, then Auto-book at the foot.
 */
export function SpendCard({
  value,
  onChange,
  autoBook,
  onAutoBookChange,
}: {
  value: number;
  onChange: (v: number) => void;
  autoBook: boolean;
  onAutoBookChange: (on: boolean) => void;
}) {
  return (
    <Card className="hc-spend-card" gap={4}>
      <SpendLimit value={value} onChange={onChange} />
      <p className="hc-spend-card__means hc-small">
        <Icon name="shield" size={16} />
        {value === 0 ? 'I’ll ask you before every booking.' : `I’ll ask you before anything over ${money(value)}.`}
      </p>
      <SettingRow
        className="hc-spend-card__auto"
        title="Auto-book within my limit"
        description={autoBook ? `On: I book quotes up to ${money(value)} and tell you right away.` : 'Off: I always ask you first.'}
        checked={autoBook}
        onCheckedChange={onAutoBookChange}
      />
    </Card>
  );
}
