import { Embedded } from '../../shells/Embedded';
import ReplacementBudget from './C71-replacement-budget';
import SavingsCenter from './C27-savings-center';
import './_budget.css';

/**
 * Review change: Budget, a property's tab before Documents (and, with two or more properties, the menu's Budget under
 * Overview: C95 ?all=budget, one section per property). What the house will cost and what it saves: Coming Replacements
 * (C71: when big items are due and what to set aside each month) then Savings (C27, the Savings center: rebates and
 * fair-price checks). Both were buttons at the top of Plan, which is now only the upkeep calendar. Each is the screen
 * itself, shown inside the tab (shells/Embedded.tsx).
 */
export function BudgetBody() {
  return (
    <div className="hc-budget">
      <Embedded>
        <ReplacementBudget variant="" />
      </Embedded>
      <Embedded>
        <SavingsCenter variant="" />
      </Embedded>
    </div>
  );
}
