import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable, TableAddButton, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { SummaryTiles, type SummaryTile } from '../../../components/SummaryTiles/SummaryTiles';
import { plural } from '../../format';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FundDialog, OwnPlanDialog } from './_budget-dialogs';
import { BudgetFlyout, KindPill, SpentFlyout } from './_budget-flyout';
import { costBy, costIn, costOf, groupOf, inTime, setAside, takeOut, THIS_YEAR, useBudget, YEAR_OUT, YEARS, type BudgetItem } from './_budget-plan';
import { glanceNav } from './_glance';
import { homeTab } from './_home-links';
import { ProjectFlyout } from './_project-flyout';
import { projectPath, quotePath } from './_project-parts';
import { QuoteGlance } from './_quote-flyout';
import { RecordCell, RecordRow, recordTable, TwoLines } from './_record-table';
import { TaskFlyout } from './_task-flyout';
import { dayLabel, money } from './_tasks';
import './_budget.css';

/**
 * Review change (Budget is one plan; was Bills and Renewals, Coming Replacements and Savings, one under another, each with
 * its own totals): what the home will likely cost and when, in one list, soonest first (_budget-plan.ts). The boxes: the
 * next 12 months, what to set aside, what you can save, and what this year has cost. Then a bar a year, so an expensive
 * one shows early; picking a bar or a box shows only what's in it. A row opens a quick look (its project's, quote's or
 * task's own flyout; an estimate's or a plan's, _budget-flyout.tsx).
 */
export function BudgetBody({ only }: { /** Coming Replacements (C71): just the appliances, with what to set aside and the rebates */ only?: 'replacements' }) {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const b = useBudget();
  const { fresh, spent, fund } = b;
  const plan = only ? b.plan.filter((i) => i.item) : b.plan;
  const [dialog, setDialog] = useState<null | 'add' | 'fund'>(null);
  const [said, setSaid] = useState('');
  const [looking, setLooking] = useState(false);
  const [showOut, setShowOut] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [shownIds, setShownIds] = useState<string[]>([]);

  /* What's picked and what's open are kept in the address, so Back from a page returns to the same place */
  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const flyId = params.get('open');
  const setFlyId = (id: string | null) => setParam('open', id);
  const show = params.get('show');
  const year = YEARS.find((y) => String(y) === show);

  const next = plan.reduce((n, i) => n + costBy(i, YEAR_OUT), 0);
  const inYear = plan.filter((i) => i.day <= YEAR_OUT);
  const sure = inYear.filter((i) => i.kind === 'Booked' || i.kind === 'Bill').reduce((n, i) => n + costBy(i, YEAR_OUT), 0);
  const rebates = plan.filter((i) => i.rebate);
  const save = rebates.reduce((n, i) => n + i.rebate!.amount, 0);
  const firstEnds = rebates.map((i) => i.rebate!.ends).sort()[0];
  // Your own plans count in it on every page
  const aside = setAside(b.plan, fund);
  const spentTotal = spent.reduce((n, s) => n + s.amount, 0);

  const picked = show === 'next-12' ? inYear : show === 'save' ? rebates : year ? plan.filter((i) => costIn(i, year) > 0) : null;
  const tiles: SummaryTile[] = [
    { key: 'next-12', label: 'Next 12 Months', value: money(Math.round(next)), meta: only ? 'On replacements' : sure ? `${money(Math.round(sure))} is booked or a bill` : 'Nothing booked yet', empty: !inYear.length },
    {
      key: 'aside',
      label: 'Set Aside Each Month',
      value: aside.monthly ? money(aside.monthly) : '$0',
      meta: !aside.monthly ? (aside.total ? 'You have enough put away' : 'Nothing big is coming') : fund?.monthly === undefined ? 'Suggested. Add what you have' : aside.short ? `Saving ${money(fund.monthly)}. ${money(aside.short)} short by ${aside.shortAt!.day.slice(0, 4)}` : `Saving ${money(fund.monthly)}. On track`,
    },
    { key: 'save', label: 'You Can Save', value: money(save), meta: save ? `${plural(rebates.length, 'rebate')}, the first ends ${dayLabel(firstEnds)}` : 'No rebates right now', empty: !save },
    { key: 'spent', label: 'Spent This Year', value: money(Math.round(spentTotal)), meta: spent.length ? `${plural(spent.length, 'thing')} done or paid` : 'Nothing yet', empty: !spent.length },
  ];
  const onTile = (key: string | null) => (key === 'aside' ? setDialog('fund') : key === 'spent' ? setLooking(true) : setParam('show', key));

  /* ---------- a row's quick look ---------- */
  const open = plan.find((i) => i.id === flyId);
  const nav = glanceNav('item', flyId ?? '', shownIds, setFlyId);
  const close = () => setFlyId(null);
  const taskPage = (id: string) => flow.go('C12', `?task=${id}&from=property`);
  const flyout = taskId ? (
    <TaskFlyout id={taskId} nav={glanceNav('task', taskId, [taskId], () => {})} carry="&from=property" onOpen={setTaskId} onPage={taskPage} onClose={() => setTaskId(null)} />
  ) : looking ? (
    <SpentFlyout spent={spent} year={THIS_YEAR} next={Math.round(next)} onTask={(id) => (setLooking(false), setTaskId(id))} onClose={() => setLooking(false)} />
  ) : !open ? null : open.job ? (
    <ProjectFlyout row={open.job} nav={nav} onPage={(tab) => navigate(`${projectPath(open.job!.id, 'property')}${tab ? `&tab=${tab}` : ''}`)} onClose={close} />
  ) : open.quote && !open.item ? (
    <QuoteGlance row={open.quote} from="property" nav={nav} onPage={(tab) => navigate(quotePath(open.quote!.id, 'property', tab))} onClose={close} />
  ) : open.id.startsWith('task:') ? (
    <TaskFlyout id={open.id.slice(5)} nav={nav} carry="&from=property" onOpen={setTaskId} onPage={taskPage} onClose={close} />
  ) : (
    <BudgetFlyout i={open} fresh={fresh} nav={nav} onSaid={setSaid} onClose={close} />
  );

  const dialogs = (
    <>
      {dialog === 'add' && <OwnPlanDialog fresh={fresh} onDone={(m) => (setDialog(null), setSaid(m))} onCancel={() => setDialog(null)} />}
      {dialog === 'fund' && <FundDialog fresh={fresh} plan={b.plan} fund={fund} onDone={(m) => (setDialog(null), setSaid(m))} onCancel={() => setDialog(null)} />}
    </>
  );
  // Kept at the bottom of the window, so it's seen wherever you are in the list
  const notice = said && (
    <div className="hc-budget__said">
      <Banner tone="success" title={said} onClose={() => setSaid('')}>
        {null}
      </Banner>
    </div>
  );

  if (!plan.length && !b.out.length)
    return (
      <div className="hc-budget">
        <StateBlock
          title="Nothing in your plan yet"
          body="Add your appliances and your agent works out when each may need replacing and what it could cost. Bills, projects and quotes show up here too. You can also add your own plans."
          actionLabel="Add to Plan"
          onAction={() => setDialog('add')}
        />
        <div className="hc-budget__start">
          <Button variant="secondary" onClick={() => navigate(homeTab('appliances'))}>
            Add Appliances
          </Button>
        </div>
        {dialogs}
      </div>
    );

  /* ---------- the list ---------- */
  const rows = picked ?? plan;
  const amountSub = (i: BudgetItem) => (i.rebate ? (inTime(i) ? `After ${money(i.rebate.amount)} back` : `${money(i.rebate.amount)} back by ${dayLabel(i.rebate.ends)}`) : i.amountSub);
  const amount = (i: BudgetItem) => i.range ?? `${money(costOf(i))}${i.repeat?.unit === 'month' && i.repeat.every === 1 ? '/month' : ''}`;
  const columns: DataTableColumn<BudgetItem>[] = [
    { key: 'item', label: 'Item', className: 'hc-c11-col--task', rowHeader: true, value: (i) => i.title, render: (i) => <RecordCell icon={i.icon} title={i.title} line={i.line} /> },
    { key: 'kind', label: 'Type', filter: true, value: (i) => i.kind, render: (i) => <KindPill kind={i.kind} /> },
    { key: 'when', label: 'When', className: 'hc-c11-col--due', value: (i) => i.day, orderLabels: ['Soonest first', 'Latest first'], render: (i) => <TwoLines first={i.when} second={i.whenSub} /> },
    { key: 'cost', label: 'Cost', className: 'hc-budget-col--cost', value: (i) => costOf(i), orderLabels: ['Lowest first', 'Highest first'], sortFirst: -1, render: (i) => <TwoLines first={amount(i)} second={amountSub(i)} /> },
  ];

  return (
    <div className="hc-budget">
      <SummaryTiles label="Budget summary" tiles={only ? tiles.filter((t) => t.key !== 'spent') : tiles} selected={picked && !year ? show : null} onSelect={onTile} />
      <YearBars plan={plan} picked={year} onPick={(y) => setParam('show', y ? String(y) : null)} mobile={mobile} />
      <DataTable<BudgetItem>
        {...recordTable}
        id="budget-plan"
        label="budget items"
        layout={mobile ? 'list' : 'table'}
        groupOf={groupOf}
        renderList={(found, _pick, grouped) => (
          <div className="hc-c40-tenant-list">
            {found.map((i, at) => (
              <div key={i.id} className="hc-budget-list__item">
                {grouped && (at === 0 || groupOf(found[at - 1]) !== groupOf(i)) && <h3 className="hc-small-semibold hc-budget-list__group">{groupOf(i)}</h3>}
                <RecordRow
                  icon={i.icon}
                  title={i.title}
                  line={[i.when, i.kind, i.rebate && `${money(i.rebate.amount)} back`].filter(Boolean).join(' · ')}
                  pill={<span className="hc-medium-semibold hc-budget-list__cost">{amount(i)}</span>}
                  onOpen={() => setFlyId(i.id)}
                />
              </div>
            ))}
          </div>
        )}
        rows={rows}
        rowKey={(i) => i.id}
        onRowClick={(i) => setFlyId(i.id)}
        onShownChange={(found) => setShownIds(found.map((i) => i.id))}
        searchText={(i) => [i.line, i.whenSub, i.item?.name].join(' ')}
        columns={columns}
        actions={<TableAddButton label="Add to Plan" onClick={() => setDialog('add')} compact={mobile} />}
      />
      {((b.unpriced > 0 && !only) || b.out.length > 0) && (
        <div className="hc-budget__after">
          {b.unpriced > 0 && !only && (
            <p className="hc-small hc-muted">
              {b.unpriced === 1 ? '1 quote has' : `${b.unpriced} quotes have`} no price yet, so {b.unpriced === 1 ? 'it isn’t' : 'they aren’t'} counted.{' '}
              <Button variant="link" size="small" onClick={() => flow.go('C40', '?view=quotes')}>
                See Quotes
              </Button>
            </p>
          )}
          {b.out.length > 0 && (
            <div>
              <p className="hc-small hc-muted">
                You took out {plural(b.out.length, 'estimate')}.{' '}
                <Button variant="link" size="small" aria-expanded={showOut} onClick={() => setShowOut(!showOut)}>
                  {showOut ? 'Hide' : 'Show'}
                </Button>
              </p>
              {showOut && (
                <ul className="hc-budget__out">
                  {b.out.map((i) => (
                    <li key={i.id}>
                      <span>
                        <span className="hc-medium-semibold">{i.title}</span> <span className="hc-small hc-muted">{[i.when, money(i.amount)].join(' · ')}</span>
                      </span>
                      <Button variant="secondary" size="small" onClick={() => (takeOut(fresh, i.id, false), setSaid(`“${i.title}” is back in your plan.`))}>
                        Put It Back
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      {notice}
      {flyout}
      {dialogs}
    </div>
  );
}

/** "$9.8K", where there's little room */
const short = (n: number) => (n < 1000 ? money(n) : `$${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`);

/** A bar for each year: how much, and what makes most of it. Pointing at one says what's in it; picking it shows only that */
function YearBars({ plan, picked, onPick, mobile }: { plan: BudgetItem[]; picked?: number; onPick: (year: number | null) => void; mobile: boolean }) {
  const [over, setOver] = useState<number | null>(null);
  const years = YEARS.map((year) => ({ year, total: Math.round(plan.reduce((n, i) => n + costIn(i, year), 0)), top: plan.filter((i) => costIn(i, year) > 0).sort((a, b) => costIn(b, year) - costIn(a, year)) }));
  const most = years.reduce((a, b) => (b.total > a.total ? b : a));
  const at = years.find((y) => y.year === (over ?? picked)) ?? most;
  const name = (y: number) => (y === THIS_YEAR ? `the rest of ${y}` : String(y));
  const top = at.top.slice(0, 3).map((i) => `${i.title} ${money(costIn(i, at.year))}`);
  return (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-budget-years">
      <h2 id="hc-budget-years" className="hc-large-bold">
        {most.total ? `${most.year} Is Your Most Expensive Year` : 'Year by Year'}
      </h2>
      <div className="hc-budget-years" role="group" aria-label="Cost by year" onMouseLeave={() => setOver(null)}>
        {years.map((y) => (
          <button
            key={y.year}
            type="button"
            className={['hc-budget-year', y.year === picked && 'hc-budget-year--on', (picked ?? most.year) !== y.year && 'hc-budget-year--rest'].filter(Boolean).join(' ')}
            aria-pressed={y.year === picked}
            aria-label={`${name(y.year)}: ${money(y.total)}`}
            disabled={!y.total}
            onMouseEnter={() => setOver(y.year)}
            onFocus={() => setOver(y.year)}
            onBlur={() => setOver(null)}
            onClick={() => onPick(y.year === picked ? null : y.year)}
          >
            <span className="hc-small-semibold hc-budget-year__total">{mobile ? short(y.total) : money(y.total)}</span>
            <span className="hc-budget-year__track">
              <span className="hc-budget-year__bar" style={{ height: `${most.total ? Math.max(2, (y.total / most.total) * 100) : 0}%` }} />
            </span>
            <span className="hc-small">{y.year === THIS_YEAR && !mobile ? `Rest of ${y.year}` : y.year}</span>
          </button>
        ))}
      </div>
      <p className="hc-small hc-muted hc-budget-years__what" aria-live="polite">
        <strong>{name(at.year).replace(/^t/, 'T')}:</strong> {top.join(', ')}
        {at.top.length > 3 && `, and ${at.top.length - 3} more`}
      </p>
      {picked && (
        <p className="hc-summary__showing hc-small" role="status">
          <span className="hc-muted">Showing: {name(picked)}</span>
          <Button variant="link" size="small" onClick={() => onPick(null)}>
            Show All
          </Button>
        </p>
      )}
    </Card>
  );
}
