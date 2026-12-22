import { Card } from '../../../components/Card/Card';
import { useFlow } from '../../prototype/flow';
import { Embedded } from '../../shells/Embedded';
import ReplacementBudget from './C71-replacement-budget';
import SavingsCenter from './C27-savings-center';
import { addDays, dayLabel, money, TODAY, useTasks } from './_tasks';
import './_budget.css';

/**
 * Review change: Bills and Renewals, first on Budget: reminders with an amount (a premium, a bill), by date, with what's
 * due in the next 12 months. Each opens its reminder; the amount is set on the reminder (Add Task, Edit Task).
 */
function BillsAndRenewals() {
  const flow = useFlow();
  const { tasks } = useTasks();
  const bills = tasks
    .filter((t) => t.type === 'Reminder' && t.amount != null && !t.off)
    .sort((a, b) => ((a.snoozed ?? a.due ?? '9999') < (b.snoozed ?? b.due ?? '9999') ? -1 : 1));
  if (!bills.length) return null;
  const yearOut = addDays(TODAY, 365);
  const total = bills.filter((t) => (t.snoozed ?? t.due ?? '9999') <= yearOut).reduce((n, t) => n + (t.amount ?? 0), 0);
  return (
    <Card padding="large" gap={3} className="hc-bills" aria-labelledby="hc-bills-title">
      <div className="hc-bills__head">
        <h2 id="hc-bills-title" className="hc-large-bold">
          Bills and Renewals
        </h2>
        <span className="hc-small hc-muted">{money(total)} due in the next 12 months</span>
      </div>
      <ul className="hc-bills__list">
        {bills.map((t) => (
          <li key={t.id}>
            <button type="button" className="hc-bills__row hc-focus-ring" onClick={() => flow.go('C12', `?task=${t.id}`)}>
              <span className="hc-bills__text">
                <span className="hc-medium-semibold">{t.title}</span>
                <span className="hc-small hc-muted">{[t.about, t.due ? dayLabel(t.snoozed ?? t.due, true) : 'No date', t.repeat && 'Repeats'].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="hc-medium-semibold">{money(t.amount!)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * Review change: Budget, a property's tab before Documents (and, with two or more properties, the menu's Budget under
 * Overview: C95 ?all=budget, one section per property). What the house will cost and what it saves: Bills and Renewals
 * (reminders with an amount), Coming Replacements (C71: when big items are due and what to set aside each month) then
 * Savings (C27, the Savings center: rebates and fair-price checks). Each screen is shown inside the tab
 * (shells/Embedded.tsx).
 */
export function BudgetBody() {
  return (
    <div className="hc-budget">
      <BillsAndRenewals />
      <Embedded>
        <ReplacementBudget variant="" />
      </Embedded>
      <Embedded>
        <SavingsCenter variant="" />
      </Embedded>
    </div>
  );
}
