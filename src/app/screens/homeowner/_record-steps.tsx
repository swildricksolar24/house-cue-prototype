import { Icon } from '../../../components/Icon/Icon';
import './_record-steps.css';

/**
 * Review change: ‹ 2 of 14 › at the top right of a record's page (an appliance, a task, a quote, a project), to go to the one before or
 * after it without going back to the list. Each arrow names what it opens (tooltip and screen readers). Nothing when the
 * list has only this one, or this one isn't in it.
 */
export function RecordSteps({ noun, plural = `${noun}s`, current, records, onGo }: { noun: string; plural?: string; current: string; /** In the list's order */ records: { id: string; name: string }[]; onGo: (id: string) => void }) {
  const at = records.findIndex((r) => r.id === current);
  if (at < 0 || records.length < 2) return null;
  const step = (to: { id: string; name: string } | undefined, dir: 'Previous' | 'Next') => {
    const name = to ? `${dir}: ${to.name}` : `No ${dir.toLowerCase()} ${noun}`;
    return (
      <button type="button" className={`hc-item-steps__btn hc-item-steps__btn--${dir.toLowerCase()} hc-focus-ring`} disabled={!to} aria-label={name} title={name} onClick={() => to && onGo(to.id)}>
        <Icon name="arrow-back" size={20} />
      </button>
    );
  };
  return (
    <nav className="hc-item-steps" aria-label={`Other ${plural}`}>
      {step(records[at - 1], 'Previous')}
      <span className="hc-small hc-item-steps__count" aria-live="polite">
        {at + 1} of {records.length}
      </span>
      {step(records[at + 1], 'Next')}
    </nav>
  );
}
