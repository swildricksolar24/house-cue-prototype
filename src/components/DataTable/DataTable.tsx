import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '../Button/Button';
import { Checkbox } from '../Checkbox/Checkbox';
import { Chip, ChipGroup } from '../Chip/Chip';
import { Icon, type IconName } from '../Icon/Icon';
import { Input } from '../Input/Input';
import './DataTable.css';

/**
 * Review change: the shared data table (it was rebuilt on each screen; listed under Known gaps). Every table gets the
 * same tools:
 * - Search: across every column that has a `value`, plus `searchText`
 * - Sort: click a column header (again to reverse); numbers, money ($1,240), dates and text each sort as you'd expect,
 *   empty cells last. In the list layout (phones) a Sort button (a pop-over like Filter's) does the same.
 * - Filter: the columns marked `filter` get a section in the Filter menu, one chip per value, any number picked; a
 *   column with `ranges` (e.g. due dates: Next 7 days, Next 30 days…, which overlap) offers them instead, one at a time
 *   (Any time by default), each with its count, and the chosen one shows under the tools with an × to remove it
 * - Active, Closed or All (when the screen gives `closed`): the first choice in the Filter menu, one at a time, starting
 *   on Active. A line under the rows says how many closed ones are left out, with Show. Search looks through closed ones too.
 * - Reorder: drag a column header to a new place (or focus its header and press Alt + ← / →); the order is kept for the
 *   session per table `id`
 * - Select (when the screen gives bulkActions): a checkbox on each row and one in the header for every row found; once
 *   any are picked, a bar over the table says how many and shows the screen's actions for them. In the list layout a
 *   Select button turns it on (renderList gets `pick`; wrap each row in SelectableItem), and Done turns it off.
 * The tools show once a table has two or more rows. `layout="list"` renders the rows with `renderList` (the phone
 * layouts) and keeps search, sort and filter. No Figma component yet.
 */
/** Given to renderList while selecting (list layout): whether a row is picked, and picking it */
export type ListPick<R> = { isPicked: (row: R) => boolean; toggle: (row: R) => void };

/**
 * A list row while selecting: a checkbox before it, and a tap anywhere on the row picks it (it doesn't open it)
 */
export function SelectableItem({ checked, label, onToggle, children }: { checked: boolean; label: string; onToggle: () => void; children: ReactNode }) {
  return (
    <div className={checked ? 'hc-dt__pick hc-dt__pick--on' : 'hc-dt__pick'}>
      <Checkbox label={`Select ${label}`} hideLabel checked={checked} onChange={onToggle} />
      <div
        className="hc-dt__pick-row"
        onClickCapture={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** One choice in a column's single-choice filter: its label and which rows it keeps */
export type DataTableRange<R> = { label: string; test: (row: R) => boolean };

export type DataTableColumn<R> = {
  key: string;
  label: string;
  /** The cell */
  render: (row: R) => ReactNode;
  /** The cell as text or a number, for search, sort and filter; a column without one can't be sorted or filtered */
  value?: (row: R) => string | number | null | undefined;
  /** Review change: what it sorts by, when not value (e.g. High, Normal, Low in that order, with value the word for filters) */
  sortValue?: (row: R) => string | number | null | undefined;
  /** Default true when there's a value */
  sortable?: boolean;
  /** Review change: not drawn as a column, but still in Search, the Filter menu and the Sort button (e.g. a task's
   *  priority, shown as a flag inside the Task cell so the table doesn't need a column for it) */
  hidden?: boolean;
  /** Offer this column in the Filter menu (default false: use it for types, statuses, rooms, people) */
  filter?: boolean;
  /** Review change: with filter, pick one of these instead of chips per value (they may overlap, e.g. date ranges) */
  ranges?: DataTableRange<R>[];
  /** Render the cell as the row's header (<th scope="row">), usually the name column */
  rowHeader?: boolean;
  /** Extra class on the column's header and cells (widths, alignment) */
  className?: string;
  /** Keep it where it is: it can't be dragged (e.g. a trailing actions column) */
  fixed?: boolean;
  /** Review change: the Sort menu's two Order choices for this column (default "A–Z, low to high" / "Z–A, high to low"),
   *  e.g. Oldest first / Newest first for a date, and which one picking it starts on (default the first) */
  orderLabels?: [string, string];
  sortFirst?: 1 | -1;
  /** Its track in a grid-drawn table (e.g. "minmax(0, 2fr)", "120px"): the table gets --hc-dt-cols, the widths in the
   *  current column order, so a row's grid-template-columns: var(--hc-dt-cols) keeps each width with its column */
  width?: string;
};

/** Which rows a table with closed ones shows */
export type DataTableView = 'active' | 'closed' | 'all';
const VIEWS: { id: DataTableView; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'closed', label: 'Closed' },
  { id: 'all', label: 'All' },
];

export type DataTableProps<R> = {
  /** Unique per table: keeps its column order for the session */
  id: string;
  /** What the rows are, plural ("documents"): the search placeholder, the table's label and the "3 of 9" count */
  label: string;
  columns: DataTableColumn<R>[];
  rows: R[];
  rowKey: (row: R) => string;
  onRowClick?: (row: R) => void;
  rowClassName?: (row: R) => string | undefined;
  /** Review change (Budget): a heading over each run of rows with the same words ("Next 3 Months"), until someone sorts the
   *  table another way; `renderList` is told whether to show them */
  groupOf?: (row: R) => string;
  /** More text a row can be found by (e.g. a line shown under its name) */
  searchText?: (row: R) => string;
  /** 'list' renders the found rows with `renderList` instead of a table (phones) */
  layout?: 'table' | 'list';
  renderList?: (rows: R[], pick?: ListPick<R>, grouped?: boolean) => ReactNode;
  /** Classes the screen already styles its table with */
  tableClassName?: string;
  wrapClassName?: string;
  /** Hide the tools (search, filter) for a table that never has more than a row or two */
  tools?: boolean;
  /** Shown at the end of the tool row (e.g. an Add button) */
  actions?: ReactNode;
  /** Review change: rows that are finished with (done, cancelled, declined) start out of the way: which ones they are, and
   *  the choice when the screen keeps it (e.g. in the address); without `view` the table keeps it */
  closed?: { test: (row: R) => boolean; view?: DataTableView; onView?: (view: DataTableView) => void };
  /** Review change: one line: the search across the row, then Filter, Sort and the actions (an Add button). The tools
   *  show from one row (not two); with none, just the actions. */
  compactTools?: boolean;
  /** Review change: shown at the start of the tool row, before the search (e.g. a By room switch) */
  leading?: ReactNode;
  /** Review change: shown above the tool row, in the same block (e.g. the section's title and Add button) */
  head?: ReactNode;
  /** Review change: the head, tools and count stay at the top while the rows scroll, at var(--hc-dt-sticky-top) */
  sticky?: boolean;
  /** Review change: the Sort button in the table layout too (it and the column headers share one sort); by default it's
   *  only in the list layout, where there are no headers to click */
  sortButton?: boolean;
  /** Paging: given the rows found (searched, filtered, sorted), the ones to show and what goes under the table (a
   *  Pagination), so search covers every page */
  page?: (found: R[]) => { rows: R[]; after?: ReactNode };
  /** More attributes on a row (e.g. aria-expanded / aria-controls for a row that opens details) */
  rowProps?: (row: R) => Record<string, string | boolean | undefined>;
  /** Told the rows found, in the order shown (searched, filtered, sorted), whenever that changes: e.g. a pop-up's
   *  Previous and Next follow the table */
  onShownChange?: (rows: R[]) => void;
  /** Review change: row selection. Given the picked rows (only those still found) and a way to clear the selection,
   *  the actions for the bar over the table (e.g. Download, Share) */
  bulkActions?: (selected: R[], clear: () => void) => ReactNode;
  /** A row's name for its checkbox ("Select Trane manual"); default its key */
  rowLabel?: (row: R) => string;
};

type Sort = { key: string; dir: 1 | -1 } | null;

const ORDER_KEY = (id: string) => `hc-table-order:${id}`;
const loadOrder = (id: string): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(ORDER_KEY(id)) ?? '[]') as string[];
  } catch {
    return [];
  }
};

const isEmpty = (v: unknown) => v === null || v === undefined || v === '' || v === '—' || v === '-';
const asText = (v: unknown) => (isEmpty(v) ? '' : String(v));

/** Numbers, money, dates, then text (natural order: "Unit 2" before "Unit 10"); empties always last */
function compare(a: unknown, b: unknown): number {
  const ea = isEmpty(a);
  const eb = isEmpty(b);
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const sa = String(a);
  const sb = String(b);
  const money = /^-?\$[\d,]+(\.\d+)?/;
  if (money.test(sa) && money.test(sb)) return parseFloat(sa.replace(/[$,]/g, '')) - parseFloat(sb.replace(/[$,]/g, ''));
  const da = Date.parse(sa);
  const db = Date.parse(sb);
  if (!Number.isNaN(da) && !Number.isNaN(db) && /\d{4}/.test(sa) && /\d{4}/.test(sb)) return da - db;
  return sa.localeCompare(sb, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Review change: the Add button at the end of a compact tool row (compactTools): "+ Add Document"; on the phone just
 * the + (its name for screen readers and as a tooltip), so the row stays on one line
 */
/** Review change: `variant` for a second Add button beside the first (secondary); `compactIcon` tells two apart on a phone */
export function TableAddButton({ label, onClick, compact = false, variant, compactIcon = 'plus' }: { label: string; onClick: () => void; compact?: boolean; variant?: ButtonVariant; compactIcon?: IconName }) {
  return compact ? (
    <Button variant={variant} icon={compactIcon} aria-label={label} title={label} onClick={onClick} />
  ) : (
    <Button variant={variant} leadingIcon="plus" onClick={onClick}>
      {label}
    </Button>
  );
}

/** Review change: the compact tool row with only its actions (an Add button), for a list with nothing to show yet */
export function TableActionsRow({ children }: { children: ReactNode }) {
  return (
    <div className="hc-dt hc-dt--compact">
      <div className="hc-dt__tools">
        <span className="hc-dt__spacer" />
        <div className="hc-dt__actions">{children}</div>
      </div>
    </div>
  );
}

export function DataTable<R>({
  id,
  label,
  columns,
  rows,
  rowKey,
  onRowClick,
  rowClassName,
  groupOf,
  searchText,
  layout = 'table',
  renderList,
  tableClassName,
  wrapClassName,
  tools = true,
  actions,
  closed,
  compactTools = false,
  sortButton = false,
  leading,
  head,
  sticky = false,
  page,
  rowProps,
  onShownChange,
  bulkActions,
  rowLabel,
}: DataTableProps<R>) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>(null);
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  // Review change: the range picked per ranged column (by label); none: Any time
  const [ranged, setRanged] = useState<Record<string, string>>({});
  const [ownView, setOwnView] = useState<DataTableView>('active');
  const view: DataTableView = closed ? (closed.view ?? ownView) : 'all';
  const [filterOpen, setFilterOpen] = useState(false);
  // Review change: Sort is a button with a pop-over, like Filter (was a drop-down)
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sortOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [sortOpen]);
  const [order, setOrder] = useState<string[]>(() => loadOrder(id));
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const filterRef = useRef<HTMLDivElement>(null);

  // Columns in the order kept for this table; new columns keep their own place, at the end
  const ordered = useMemo(() => {
    const byKey = new Map(columns.map((c) => [c.key, c]));
    const kept = order.filter((k) => byKey.has(k)).map((k) => byKey.get(k)!);
    const rest = columns.filter((c) => !order.includes(c.key));
    const all = [...kept, ...rest];
    // Fixed columns stay where the screen put them
    const fixed = columns.map((c, i) => [c, i] as const).filter(([c]) => c.fixed);
    const moving = all.filter((c) => !c.fixed);
    fixed.forEach(([c, i]) => moving.splice(Math.min(i, moving.length), 0, c));
    return moving.filter((c) => !c.hidden);
  }, [columns, order]);

  const saveOrder = (keys: string[]) => {
    setOrder(keys);
    try {
      sessionStorage.setItem(ORDER_KEY(id), JSON.stringify(keys));
    } catch {
      /* storage full or off: the order lasts until the page changes */
    }
  };
  const move = (from: string, to: string) => {
    if (from === to) return;
    const keys = ordered.map((c) => c.key);
    const fromAt = keys.indexOf(from);
    keys.splice(fromAt, 1);
    keys.splice(keys.indexOf(to) + (fromAt <= keys.indexOf(to) ? 1 : 0), 0, from);
    saveOrder(keys);
  };

  const filterCols = columns.filter((c) => c.filter && c.value);
  // Active is where the list starts, not a filter someone picked, so a search looks through the closed ones too
  const viewed = !closed || view === 'all' || (view === 'active' && query.trim()) ? rows : rows.filter((r) => closed.test(r) === (view === 'closed'));
  // A value already picked stays, so it can be taken off
  const valuesOf = (c: DataTableColumn<R>) =>
    [...new Set([...viewed.map((r) => asText(c.value!(r))), ...(filters[c.key] ?? [])].filter(Boolean))].sort((a, b) => compare(a, b));

  const { shown, closedOut } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (r: R) => {
      for (const [key, picked] of Object.entries(filters)) {
        if (!picked.length) continue;
        const col = columns.find((c) => c.key === key);
        if (col?.value && !picked.includes(asText(col.value(r)))) return false;
      }
      for (const [key, choice] of Object.entries(ranged)) {
        const range = columns.find((c) => c.key === key)?.ranges?.find((x) => x.label === choice);
        if (range && !range.test(r)) return false;
      }
      if (!q) return true;
      const text = [...columns.map((c) => (c.value ? asText(c.value(r)) : '')), searchText?.(r) ?? ''].join(' ').toLowerCase();
      return q.split(/\s+/).every((w) => text.includes(w));
    };
    let list = viewed.filter(matches);
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.value) list = [...list].sort((a, b) => {
        const by = col.sortValue ?? col.value!;
        const va = by(a);
        const vb = by(b);
        // empties stay last whichever way it sorts
        if (isEmpty(va) || isEmpty(vb)) return compare(va, vb);
        return compare(va, vb) * sort.dir;
      });
    }
    // The closed ones a line under the rows offers to show (or hide)
    return { shown: list, closedOut: closed && view !== 'closed' && !q ? rows.filter((r) => closed.test(r) && matches(r)).length : 0 };
  }, [rows, columns, filters, ranged, query, sort, searchText, view, closed]);

  // Told when the rows found change (compared by key, so a new array with the same rows doesn't call it again)
  const shownKeys = shown.map(rowKey).join('\u0000');
  const shownRef = useRef(shown);
  shownRef.current = shown;
  useEffect(() => {
    onShownChange?.(shownRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKeys]);

  // Selection (table layout with bulkActions): kept by row key; only rows still found count
  const [picked, setPicked] = useState<string[]>([]);
  // The list layout selects only after Select is pressed (a tap otherwise opens the row)
  const [selectMode, setSelectMode] = useState(false);
  const listSelect = !!bulkActions && layout === 'list';
  const selecting = !!bulkActions && (layout === 'table' || selectMode);
  const selectedRows = selecting ? shown.filter((r) => picked.includes(rowKey(r))) : [];
  const allPicked = selecting && shown.length > 0 && selectedRows.length === shown.length;
  const togglePicked = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const toggleAll = () => setPicked(allPicked ? [] : shown.map(rowKey));
  const clearPicked = () => setPicked([]);
  const pick: ListPick<R> | undefined = listSelect && selectMode ? { isPicked: (r) => picked.includes(rowKey(r)), toggle: (r) => togglePicked(rowKey(r)) } : undefined;

  // The Filter menu closes on a click outside it or Esc
  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [filterOpen]);

  const sortable = (c: DataTableColumn<R>) => !!c.value && c.sortable !== false;
  const toggleSort = (c: DataTableColumn<R>) => {
    const next: Sort = sort?.key !== c.key ? { key: c.key, dir: 1 } : sort.dir === 1 ? { key: c.key, dir: -1 } : null;
    setSort(next);
    setAnnounce(next ? `Sorted by ${c.label}, ${next.dir === 1 ? 'ascending' : 'descending'}` : 'Sort cleared');
  };
  const picks = Object.values(filters).reduce((n, v) => n + v.length, 0) + Object.keys(ranged).length;
  const viewPicked = !!closed && view !== 'active';
  const filterCount = picks + (viewPicked ? 1 : 0);
  const active = !!query.trim() || picks > 0;
  const setView = (v: DataTableView) => {
    setOwnView(v);
    closed?.onView?.(v);
    // A value only the other rows have (e.g. Status: Done, back on Active) would leave nothing to see
    const next = v === 'all' ? rows : rows.filter((r) => closed!.test(r) === (v === 'closed'));
    setFilters((f) => Object.fromEntries(Object.entries(f).map(([key, vals]) => [key, vals.filter((x) => next.some((r) => asText(columns.find((c) => c.key === key)?.value?.(r)) === x))])));
  };
  const clearFilters = () => {
    setFilters({});
    setRanged({});
    if (viewPicked) setView('active');
  };
  const clearAll = () => {
    setQuery('');
    clearFilters();
  };
  const pickRange = (key: string, choice: string | null) =>
    setRanged((r) => {
      const next = { ...r };
      if (choice) next[key] = choice;
      else delete next[key];
      return next;
    });
  const togglePick = (key: string, v: string) =>
    setFilters((f) => {
      const cur = f[key] ?? [];
      return { ...f, [key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
    });

  const controls = rows.length > (compactTools ? 0 : 1) || active;
  const showTools = tools && (controls || (compactTools && !!actions));
  const toolRow = showTools && (
    <div className="hc-dt__tools">
      {leading && <div className="hc-dt__leading">{leading}</div>}
      {controls ? (
        <div className="hc-dt__search">
          <Input label={`Search ${label}`} hideLabel type="search" placeholder="Search" value={query} onValueChange={setQuery} />
        </div>
      ) : (
        <span className="hc-dt__spacer" />
      )}
      {controls && (filterCols.length > 0 || closed) && (
        <div className="hc-dt__filter" ref={filterRef}>
          {/* Review change: an icon button (was a Filter text button); a dot with the count once filters are picked */}
          <span className="hc-dt__btn">
          <Button
            variant="secondary"
            icon="filter"
            className={filterCount ? 'hc-dt__filter-btn hc-dt__filter-btn--on' : 'hc-dt__filter-btn'}
            aria-label={filterCount ? `Filter, ${filterCount} picked` : 'Filter'}
            title="Filter"
            aria-expanded={filterOpen}
            aria-haspopup="dialog"
            onClick={() => setFilterOpen((o) => !o)}
            onKeyDown={(e: KeyboardEvent) => e.key === 'Escape' && setFilterOpen(false)}
          />
          {filterCount > 0 && (
            <span className="hc-dt__badge" aria-hidden>
              {filterCount}
            </span>
          )}
          </span>
          {filterOpen && (
            <div className="hc-dt__menu" role="dialog" aria-label={`Filter ${label}`} onKeyDown={(e) => e.key === 'Escape' && setFilterOpen(false)}>
              {closed && (
                <fieldset className="hc-dt__group">
                  <legend className="hc-small-semibold">Show</legend>
                  <ChipGroup aria-label="Show" role="radiogroup">
                    {VIEWS.map((v) => {
                      const n = v.id === 'all' ? rows.length : rows.filter((r) => closed.test(r) === (v.id === 'closed')).length;
                      return (
                        <Chip key={v.id} size="small" role="radio" aria-checked={view === v.id} selected={view === v.id} className={n ? undefined : 'hc-dt__chip--none'} onClick={() => setView(v.id)}>
                          {v.label} <span className="hc-dt__chip-count">{n}</span>
                        </Chip>
                      );
                    })}
                  </ChipGroup>
                </fieldset>
              )}
              {filterCols.map((c) => (
                <fieldset key={c.key} className="hc-dt__group">
                  <legend className="hc-small-semibold">{c.label}</legend>
                  {c.ranges ? (
                    <ChipGroup aria-label={c.label} role="radiogroup">
                      <Chip size="small" role="radio" aria-checked={!ranged[c.key]} selected={!ranged[c.key]} onClick={() => pickRange(c.key, null)}>
                        Any time
                      </Chip>
                      {c.ranges.map((x) => {
                        const on = ranged[c.key] === x.label;
                        const n = viewed.filter(x.test).length;
                        return (
                          <Chip key={x.label} size="small" role="radio" aria-checked={on} selected={on} className={n ? undefined : 'hc-dt__chip--none'} onClick={() => pickRange(c.key, x.label)}>
                            {x.label} <span className="hc-dt__chip-count">{n}</span>
                          </Chip>
                        );
                      })}
                    </ChipGroup>
                  ) : (
                  <ChipGroup aria-label={c.label}>
                    {valuesOf(c).map((v) => {
                      const on = (filters[c.key] ?? []).includes(v);
                      return (
                        <Chip key={v} size="small" selected={on} aria-pressed={on} onClick={() => togglePick(c.key, v)}>
                          {v}
                        </Chip>
                      );
                    })}
                  </ChipGroup>
                  )}
                </fieldset>
              ))}
              <div className="hc-dt__menu-foot">
                {/* Review change: "Clear" (was "Clear filters", always shown and greyed out); only there, highlighted, once a filter is picked */}
                {filterCount > 0 && (
                  <Button
                    variant="secondary"
                    size="small"
                    className="hc-dt__clear"
                    onClick={clearFilters}
                  >
                    Clear
                  </Button>
                )}
                <Button size="small" className="hc-dt__done" onClick={() => setFilterOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {/* compact: an icon (pressed while picking), so the row stays on one line on the phone */}
      {listSelect && rows.length > 0 && compactTools && (
        <Button
          variant="secondary"
          icon="checklist"
          className={selectMode ? 'hc-dt__filter-btn hc-dt__filter-btn--on' : 'hc-dt__filter-btn'}
          aria-label={selectMode ? 'Done selecting' : 'Select'}
          title={selectMode ? 'Done selecting' : 'Select'}
          aria-pressed={selectMode}
          onClick={() => {
            setSelectMode((m) => !m);
            clearPicked();
          }}
        />
      )}
      {listSelect && rows.length > 0 && !compactTools && (
        <Button
          variant="secondary"
          size="small"
          aria-pressed={selectMode}
          onClick={() => {
            setSelectMode((m) => !m);
            clearPicked();
          }}
        >
          {selectMode ? 'Done' : 'Select'}
        </Button>
      )}
      {/* Review change: a Sort button (was a Sort by drop-down), where there are no column headers to click (or asked for) */}
      {controls && (layout === 'list' || sortButton || compactTools) && columns.some(sortable) && (
        <div className="hc-dt__filter" ref={sortRef}>
          <span className="hc-dt__btn">
          <Button
            variant="secondary"
            icon="sort"
            className={sort ? 'hc-dt__filter-btn hc-dt__filter-btn--on' : 'hc-dt__filter-btn'}
            aria-label={sort ? `Sort, by ${columns.find((c) => c.key === sort.key)?.label ?? ''}` : 'Sort'}
            title="Sort"
            aria-expanded={sortOpen}
            aria-haspopup="dialog"
            onClick={() => setSortOpen((o) => !o)}
            onKeyDown={(e: KeyboardEvent) => e.key === 'Escape' && setSortOpen(false)}
          />
          {/* Review change: once sorted, a blue X at the button's top right (where Filter shows its count) clears the sort */}
          {sort && (
            <button
              type="button"
              className="hc-dt__badge hc-dt__badge--clear"
              aria-label="Clear sort"
              title="Clear sort"
              onClick={() => {
                setSort(null);
                setSortOpen(false);
              }}
            >
              <Icon name="close-small" size={16} />
            </button>
          )}
          </span>
          {sortOpen && (
            <div className="hc-dt__menu" role="dialog" aria-label={`Sort ${label}`} onKeyDown={(e) => e.key === 'Escape' && setSortOpen(false)}>
              <fieldset className="hc-dt__group">
                <legend className="hc-small-semibold">Sort by</legend>
                <ChipGroup aria-label="Sort by">
                  <Chip size="small" selected={!sort} aria-pressed={!sort} onClick={() => setSort(null)}>
                    As listed
                  </Chip>
                  {columns.filter(sortable).map((c) => {
                    const on = sort?.key === c.key;
                    return (
                      <Chip key={c.key} size="small" selected={on} aria-pressed={on} onClick={() => setSort({ key: c.key, dir: on ? sort!.dir : c.sortFirst ?? 1 })}>
                        {c.label}
                      </Chip>
                    );
                  })}
                </ChipGroup>
              </fieldset>
              {sort && (
                <fieldset className="hc-dt__group">
                  <legend className="hc-small-semibold">Order</legend>
                  <ChipGroup aria-label="Order">
                    {([1, -1] as const).map((dir) => (
                      <Chip key={dir} size="small" selected={sort.dir === dir} aria-pressed={sort.dir === dir} onClick={() => setSort({ key: sort.key, dir })}>
                        {(() => {
                          const labels = columns.find((c) => c.key === sort.key)?.orderLabels ?? ['A–Z, low to high', 'Z–A, high to low'];
                          return dir === 1 ? labels[0] : labels[1];
                        })()}
                      </Chip>
                    ))}
                  </ChipGroup>
                </fieldset>
              )}
              <div className="hc-dt__menu-foot">
                {sort && (
                  <Button variant="secondary" size="small" className="hc-dt__clear" onClick={() => setSort(null)}>
                    Clear
                  </Button>
                )}
                <Button size="small" className="hc-dt__done" onClick={() => setSortOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {actions && <div className="hc-dt__actions">{actions}</div>}
    </div>
  );
  const status = showTools && (
    <p className="hc-small hc-muted hc-dt__count" aria-live="polite">
      {active ? `Showing ${shown.length} of ${viewed.length}` : ''}
      {active && (
        <Button variant="link" size="small" onClick={clearAll}>
          Clear
        </Button>
      )}
      <span className="hc-dt__sr">{announce}</span>
    </p>
  );
  // Review change (closed): "14 closed projects · Show" under the rows, so what's left out is never a surprise
  const closedLine = closedOut > 0 && (
    <p className="hc-small hc-muted hc-dt__closed">
      {closedOut} closed {closedOut === 1 ? label.replace(/s$/, '') : label}
      <span aria-hidden>·</span>
      <Button variant="link" size="small" aria-label={`${view === 'all' ? 'Hide' : 'Show'} closed ${label}`} onClick={() => setView(view === 'all' ? 'active' : 'all')}>
        {view === 'all' ? 'Hide' : 'Show'}
      </Button>
    </p>
  );
  const none = rows.length > 0 && shown.length === 0 && (closed && !active ? (
    <p className="hc-medium hc-muted hc-dt__none-yet">
      No {view === 'all' ? '' : `${view} `}
      {label} right now.
    </p>
  ) : (
    <div className="hc-dt__none">
      <p className="hc-medium">No {label} match.</p>
      <Button variant="secondary" size="small" onClick={clearAll}>
        Clear search and filters
      </Button>
    </div>
  ));

  // The bar: shown once rows are picked (and on the phone for as long as Select is on, with Select all)
  const bulkBar = (selectedRows.length > 0 || pick) && (
    <div className="hc-dt__bulk" role="region" aria-label={`${selectedRows.length} ${label} selected`}>
      <span className="hc-medium-semibold">{selectedRows.length ? `${selectedRows.length} selected` : `Tap ${label} to select them`}</span>
      {selectedRows.length > 0 && <div className="hc-dt__bulk-actions">{bulkActions!(selectedRows, clearPicked)}</div>}
      {pick && !allPicked ? (
        <Button variant="link" size="small" onClick={toggleAll}>
          Select all
        </Button>
      ) : (
        <Button variant="link" size="small" onClick={clearPicked}>
          Clear selection
        </Button>
      )}
    </div>
  );
  // Review change: the range picked in a ranged filter, under the tools, with an × to go back to Any time
  const rangeTags = (viewPicked || Object.keys(ranged).length > 0) && (
    <div className="hc-dt__picked">
      {viewPicked && (
        <Chip size="small" selected className="hc-dt__picked-chip" aria-label={`Showing ${view}. Go back to active`} onClick={() => setView('active')}>
          Show: {VIEWS.find((v) => v.id === view)!.label} <span aria-hidden>×</span>
        </Chip>
      )}
      {Object.entries(ranged).map(([key, choice]) => {
        const col = columns.find((c) => c.key === key);
        return (
          <Chip key={key} size="small" selected className="hc-dt__picked-chip" aria-label={`Remove filter: ${col?.label}, ${choice}`} onClick={() => pickRange(key, null)}>
            {col?.label}: {choice} <span aria-hidden>×</span>
          </Chip>
        );
      })}
    </div>
  );
  // The head, tools and count, in one block (that can stay at the top)
  const top =
    head || sticky ? (
      <div className={sticky ? 'hc-dt__top hc-dt__top--sticky' : 'hc-dt__top'}>
        {head}
        {toolRow}
        {rangeTags}
        {status}
      </div>
    ) : (
      <>
        {toolRow}
        {rangeTags}
        {status}
      </>
    );
  if (layout === 'list' && renderList)
    return (
      <div className={compactTools ? 'hc-dt hc-dt--list hc-dt--compact' : 'hc-dt hc-dt--list'}>
        {top}
        {bulkBar}
        {none || renderList(shown, pick, !!groupOf && !sort)}
        {closedLine}
      </div>
    );

  const paged = page ? page(shown) : { rows: shown, after: null };

  const onDragStart = (c: DataTableColumn<R>) => (e: DragEvent) => {
    setDragKey(c.key);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', c.key);
  };
  const onDrop = (c: DataTableColumn<R>) => (e: DragEvent) => {
    e.preventDefault();
    if (dragKey && !c.fixed) {
      move(dragKey, c.key);
      setAnnounce(`Moved ${columns.find((x) => x.key === dragKey)?.label} column`);
    }
    setDragKey(null);
    setOverKey(null);
  };
  const onHeaderKey = (c: DataTableColumn<R>) => (e: KeyboardEvent) => {
    if (!e.altKey || c.fixed || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    // not the browser's or the prototype bar's Back
    e.stopPropagation();
    const movable = ordered.filter((x) => !x.fixed);
    const at = movable.findIndex((x) => x.key === c.key);
    const to = movable[at + (e.key === 'ArrowLeft' ? -1 : 1)];
    if (!to) return;
    const keys = ordered.map((x) => x.key);
    const a = keys.indexOf(c.key);
    const b = keys.indexOf(to.key);
    [keys[a], keys[b]] = [keys[b], keys[a]];
    saveOrder(keys);
    setAnnounce(`${c.label} column moved ${e.key === 'ArrowLeft' ? 'left' : 'right'}`);
    // keep focus on the moved header
    const target = e.currentTarget as HTMLElement;
    requestAnimationFrame(() => target.focus());
  };

  const cols = ordered.some((c) => c.width) ? [...(selecting ? ['44px'] : []), ...ordered.map((c) => c.width ?? 'auto')] : null;

  return (
    <div className={compactTools ? 'hc-dt hc-dt--compact' : 'hc-dt'}>
      {top}
      {bulkBar}
      {none || (
        <div className={wrapClassName ?? 'hc-dt__wrap'}>
          <table
            className={['hc-dt__table', tableClassName ?? 'hc-dt__table--plain'].join(' ')}
            aria-label={label[0].toUpperCase() + label.slice(1)}
            style={cols ? ({ '--hc-dt-cols': cols.join(' ') } as CSSProperties) : undefined}
          >
            <thead>
              <tr>
                {selecting && (
                  <th scope="col" className="hc-dt__select">
                    <Checkbox
                      label={allPicked ? `Clear all ${label}` : `Select all ${label}`}
                      hideLabel
                      checked={allPicked}
                      indeterminate={!allPicked && selectedRows.length > 0}
                      onChange={toggleAll}
                    />
                  </th>
                )}
                {ordered.map((c) => {
                  const dir = sort?.key === c.key ? sort.dir : 0;
                  const head = sortable(c) ? (
                    <button type="button" className="hc-dt__sort" onClick={() => toggleSort(c)} onKeyDown={onHeaderKey(c)} title={c.fixed ? undefined : 'Click to sort · drag to move (or Alt + ← →)'}>
                      {c.label}
                      <span className={`hc-dt__arrow${dir ? ` hc-dt__arrow--${dir === 1 ? 'up' : 'down'}` : ''}`} aria-hidden>
                        <Icon name="arrow-back" size={16} />
                      </span>
                    </button>
                  ) : (
                    <span className="hc-dt__plain" tabIndex={c.fixed || !c.label ? undefined : 0} onKeyDown={onHeaderKey(c)}>
                      {c.label}
                    </span>
                  );
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      className={[c.className, !c.fixed && 'hc-dt__th--move', overKey === c.key && dragKey !== c.key && 'hc-dt__th--over', dragKey === c.key && 'hc-dt__th--drag'].filter(Boolean).join(' ') || undefined}
                      aria-sort={dir === 1 ? 'ascending' : dir === -1 ? 'descending' : sortable(c) ? 'none' : undefined}
                      draggable={!c.fixed}
                      onDragStart={c.fixed ? undefined : onDragStart(c)}
                      onDragOver={(e) => {
                        if (!dragKey || c.fixed) return;
                        e.preventDefault();
                        setOverKey(c.key);
                      }}
                      onDragLeave={() => setOverKey((k) => (k === c.key ? null : k))}
                      onDrop={onDrop(c)}
                      onDragEnd={() => {
                        setDragKey(null);
                        setOverKey(null);
                      }}
                    >
                      {head}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((r, at) => {
                const click = onRowClick ? () => onRowClick(r) : undefined;
                const group = groupOf && !sort ? groupOf(r) : undefined;
                const row = (
                  <tr
                    {...rowProps?.(r)}
                    key={rowKey(r)}
                    className={[click && 'hc-dt__row--link', rowClassName?.(r)].filter(Boolean).join(' ') || undefined}
                    onClick={click}
                    onKeyDown={click ? (e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && (e.preventDefault(), click()) : undefined}
                    tabIndex={click ? 0 : undefined}
                    aria-selected={selecting ? picked.includes(rowKey(r)) : undefined}
                  >
                    {selecting && (
                      // a click on the box picks the row; it doesn't open it
                      <td className="hc-dt__select" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                        <Checkbox label={`Select ${rowLabel ? rowLabel(r) : rowKey(r)}`} hideLabel checked={picked.includes(rowKey(r))} onChange={() => togglePicked(rowKey(r))} />
                      </td>
                    )}
                    {ordered.map((c) =>
                      c.rowHeader ? (
                        <th key={c.key} scope="row" className={c.className}>
                          {c.render(r)}
                        </th>
                      ) : (
                        <td key={c.key} className={c.className}>
                          {c.render(r)}
                        </td>
                      ),
                    )}
                  </tr>
                );
                if (!group || (at > 0 && groupOf!(paged.rows[at - 1]) === group)) return row;
                return (
                  <Fragment key={`group ${group}`}>
                    <tr className="hc-dt__group">
                      <th scope="rowgroup" colSpan={ordered.length + (selecting ? 1 : 0)}>
                        {group}
                      </th>
                    </tr>
                    {row}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!none && paged.after}
      {closedLine}
    </div>
  );
}
