import { Explainer } from '../../shells/Explainer';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { BudgetBody } from './_budget';
import { RecordsCrumb, recordBack, recordNav, recordTab } from './_home-records';
import './C71-replacement-budget.css';

/**
 * C71 Replacement budget — Figma mobile 216:15974 (batch 211:56277), web 216:18076 (batch 211:56278).
 * J1 Home record & maintenance step 10.
 * Review change (Budget is one plan): the appliances of the budget (_budget.tsx) on a page of their own: when each will
 * likely need replacing, what it costs, what to set aside. It had four of its own, with other years and a monthly amount
 * that didn't match. An estimate's year and cost are changed in its flyout (was the Assumptions card).
 */
export default function ReplacementBudget(_: ScreenProps) {
  const { device } = usePrototype();
  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Coming Replacements', backTo: recordBack('budget') }} tab={recordTab('budget')} background="page">
        <Explainer k="coming-replacements" />
        <BudgetBody only="replacements" />
      </MobileShell>
    );
  }
  return (
    <WebShell nav={recordNav('budget')}>
      <div className="hc-web">
        {/* Review change: this page sits under Budget (was Plan; _home-records.tsx) */}
        <RecordsCrumb place="budget" current="Coming Replacements" />
        <header className="hc-c71-web__head">
          <h1 className="hc-h2">Coming Replacements</h1>
          <p className="hc-medium hc-muted">When each appliance will likely need replacing, and what to set aside</p>
        </header>
        <BudgetBody only="replacements" />
      </div>
    </WebShell>
  );
}
