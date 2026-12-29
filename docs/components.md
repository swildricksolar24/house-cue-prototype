# Component cheat sheet

All HouseCue (HC/*) components in `src/components/<Name>/<Name>.tsx`. Each has stories in Storybook (`npm run storybook`, port 6008) linked to its Figma node. Read the component file when you need the exact prop types.

## Foundations
- **Icon** `{ name: IconName, size?: 16|20|24|28|36, label? }` — icons (review change: + print, for the document pop-up; + minus, for Show Less; + flag, for a Deadline): account, calendar, caution, chat, check, checkbox, checkbox-checked, close, close-small, credit-card, dashboard, data, delete, devices, document, dollar-sign, email, error, help, home, in-process, information, location, lock, notification, orders, phone (review change, not in Figma), plus, rating-hollow, review, schedule, search, service, shield, star, success, tasks, users, visibility. Colour = currentColor.
- **Logo** `{ type?: 'horizontal'|'symbol', color?: 'auto'|'light'|'dark'|'mono', height?, fill? }` (fill: full width of the parent, e.g. the side nav column)

## Forms
- **Button** `{ variant?: 'primary'|'secondary'|'tertiary'|'destructive'|'link', size?: 'small'|'medium'|'large', leadingIcon?, trailingIcon?, icon? (icon-only, needs aria-label), loading?, fullWidth?, to? }` + button attrs. Medium 44 default; Large 52 for onboarding/hero CTAs.
- **Input** `{ label, hideLabel?, required?, type?: 'text'|'email'|'phone'|'number'|'code'|'search'|'multiline', size?: 'medium'|'large', helper?, error?, value?/defaultValue?, onValueChange?, leadingIcon?, trailingAction?, rows? }` + input attrs (readOnly, disabled).
- **Select** `{ label, hideLabel?, required?, options: {value,label,disabled?}[], placeholder?, value?/defaultValue?, onValueChange?, size?, helper?, error? }`
- **DatePicker** `{ label, hideLabel?, required?, value? (YYYY-MM-DD), onValueChange?, placeholder?, helper?, error?, disabled?, today? }` — HC/Input field that opens a month calendar (no Figma frame yet); helpers `formatIsoDate`, `parseDisplayDate`. FormDialog fields take `kind: 'date'`. `inline` opens the calendar in the flow (inside a pop-up, so it isn't cut off).
- **ComboBox** `{ label, options: { value, label, detail? }[], value?, onValueChange?, noneLabel?, placeholder?, searchPlaceholder?, required?, helper?, error?, inline?, defaultOpen? }` — HC/Select's field opening a search box over the options (type to narrow by name or second line, ↑↓ Enter, Esc); for long lists like projects and appliances (no Figma component yet). `noneLabel` adds a first row that clears the choice; `inline` as DatePicker.
- **CodeEntry** `{ label?, required?=true, helper?, error?, length?=6, value?/defaultValue?, onValueChange?, onComplete? }`
- **Checkbox** `{ label?, hideLabel?, indeterminate?, error?, required? }` + checkbox attrs
- **Radio** `{ label?, error? }` + radio attrs (group with `name`)
- **Switch** `{ label?, switchPosition?: 'start'|'end', checked?/defaultChecked?, onCheckedChange?, disabled? }` (also covers HC/Toggle)
- **SettingRow** `{ title, description?, checked?/defaultChecked?, onCheckedChange?, disabled? }`
- **ConsentRow** `{ children, required?=true, checked?/defaultChecked?, onChange?, error?, linkLabel?='Read', linkHref?, onLinkClick? }`
- **NumberStepper** `{ title, helper?, value?/defaultValue?, onValueChange?, min?, max?, step? }`
- **Upload** `{ state?: 'idle'|'dragging'|'uploading'|'done'|'error', onFiles?, accept?, hint?, fileName?, progress?, meta?, onCancel?, onReplace?, errorTitle?, errorMessage?, onRetry? }`
- **Chip** `{ selected?, size?: 'medium'|'small' }` + button attrs; **ChipGroup** `{ scroll? }` + div attrs — pill buttons for filters, time slots, tags and small tab rows (no Figma component yet). Set the semantics yourself: `role="radio"` + `aria-checked` in a radiogroup, `role="tab"` + `aria-selected`, or `aria-pressed` for toggles (the default when `selected` is set and there is no role). Its words show in Title Case (`chipCase.ts`, below). `scroll` keeps one row that scrolls sideways.

## Feedback
- **StatusPill** `{ label, tone?: 'neutral'|'info'|'success'|'warning'|'danger' }` — tone defaults from the label via `toneForLabel(label)`. The label shows in Title Case.
- **Chips read in Title Case** (`src/components/chipCase.ts`): Chip, StatusPill and the tags on ActionCard, ChangeOrderCard, QuoteStandingPanel and TaskRow capitalize each main word as they're drawn ("Ready to Compare", "Veteran-Owned"), so labels, filters and comparisons in the code keep the words they had. Short joining words, units, addresses and full sentences are left alone. A tag drawn some other way uses `chipCase(text)`, or is written in Title Case.
- **Banner** `{ tone?: 'info'|'success'|'warning'|'error', title?, children, onClose?, closeLabel? }` (onClose adds a × at the top right; not in Figma yet)
- **StateBlock** `{ kind?: 'empty'|'error', title, body?, actionLabel?, onAction?, icon? }` — empty/error state frames.
- **SkeletonCard** `{ avatar?=true, label? }` — loading state frames (stack 3–4).
- **DisclosureNote** `{ variant?: 'note'|'info-icon', children?, learnMoreLabel?, onLearnMore?, onDismiss? }`
- **MembersLock** `{ title?, body?, actionLabel?='Upgrade', onAction?, to? }`

## Navigation (screens normally get these through `MobileShell` / `WebShell`)
- **StatusBar**, **HomeHeader**, **TabBar** (`role`, `active`, `paths`, `disabled`, `disabledTitle`), **VendorTabBar** (`active`, `paths`, `disabled`, `disabledTitle`), **WebTopBar** (`type: 'onboarding'|'marketing'`), **WebSideNav** (`role`, `active`, `items`: in place of the role's, e.g. `homeownerSinglePropertyMenu` for a homeowner with one property, `disabled`, `emergencyDisabled`, `disabledTitle`, `hideSwitcher`, `itemNotes`), **VendorWebSideNav** (`active`, `paths`, `disabled`, `disabledTitle`, `logoTo`, `helpTo`, `helpActive`: highlights the Help row), **ConsoleSideNav**, **ConsoleBreadcrumb** `{ parent, current, homeTo?, homeLabel? }`.
- **AppBar** `{ title, showBack?=true, backTo?, onBack?, step?, action?: ReactNode, progress?: 0–1 }` — onboarding steps show `step` ("2 of 7") and `progress`.
- **BottomActions** `{ primaryLabel, primaryTo?, onPrimary?, primaryDisabled?, primaryLoading?, backLabel?, onBack?, secondaryLabel?, onSecondary?, showHomeIndicator? }` — pass as `MobileShell bottom`. `backLabel` adds a secondary Back button left of the primary (review change, pro sign-up).
- **AgentFab** `{ size?: 'compact'|'extended', label?, to?, onClick? }` — review change: the page frames place it (compact, icon only) as Ask Agent's floating icon on every signed-in page (`shells/AskAgent.tsx`); screens don't place their own.
- **PushCard** `{ meta, title, body }` — notification previews.
- **Pagination** `{ page, pageCount, onPageChange, label? }` — page stepper: Previous, page numbers (the current one filled; first, last and neighbours with … gaps past 7 pages), Next. Under 400px wide it shows the arrows and "Page 2 of 3". `page` counts from 1; `label` names it for screen readers ("Article pages"). No Figma component yet. Used on C32 Help.
- **SectionNav** `{ config: SectionNavConfig, collapsed, onToggle }` — the section menu, a second side menu beside the main one inside a section (a property, Find a Pro, Settings, the pro's Jobs, Earnings and Account). `config`: `label` (screen readers), `title`, `subtitle?`, `icon` (shown folded), `back?` ({label, to}, e.g. ← All Properties), `groups` ({heading?, items}), `footer?` (pinned items, e.g. Report Emergency with `tone: 'danger'`). An item is a link (`to`) or a button (`onClick(row)`), with `count`/`countLabel`, `alert` (red dot), `active`, `expanded`. Folded (`collapsed`) it's a 64px strip of icons with tooltips; the panel button at the bottom calls `onToggle`. Screens don't use it directly: WebShell's `section` prop (or `shells/sectionMenus.tsx`) and the pro app's ProAppWebPage place it (`shells/sectionLayout.tsx`). No Figma component yet.
- **DataTable** `{ id, label, columns, rows, rowKey, onRowClick?, layout?: 'table'|'list', renderList?, tableClassName?, wrapClassName?, tools?, actions?, closed?, groupOf?, onShownChange?, bulkActions?, rowLabel? }` — every data table: `groupOf(row)` puts a heading row over each run of rows with the same words until a column is sorted (in the list layout `renderList` gets `grouped` as its third argument and draws them itself); `closed` (`{ test, view?, onView? }`) starts the list on its active rows, with Active / Closed / All first in Filter and a line under the rows for the ones left out; Search, click a header to sort, a Filter menu (columns with `filter: true`), drag a header (or Alt + ← / →) to move a column, kept per `id` for the session. Columns: `{ key, label, render, value?, sortValue?, filter?, ranges?, rowHeader?, fixed?, hidden? }`; `sortValue` sorts by something other than `value` (e.g. High → Normal → Low while the filter shows the words); `hidden` keeps a column out of the table but in Search, Filter and the Sort button; `ranges` (`{ label, test }[]`, e.g. `dateRanges()` in `src/app/dateRanges.ts`) makes a column's filter one choice at a time (Any time first, counts on each), shown under the tools with an ×; a column needs `value` (text or a number) to be searched, sorted or filtered. `layout="list"` + `renderList` for phone lists (adds a Sort by menu; review change: once sorted, a blue X at the Sort button's top right, where Filter shows its count, clears the sort). `bulkActions(selected, clear)` adds a checkbox column and a bar with those actions once rows are picked (in the list layout a Select button turns it on: `renderList(rows, pick)` gets `pick` and wraps each row in `SelectableItem`); `onShownChange` gets the rows found in their shown order (e.g. for a pop-up's Previous / Next). Tools show from two rows. `compactTools` (review change): one line: the search open across the row, then Filter, Select (phone, as an icon), Sort and `actions`; the tools show from one row, and with none just the actions. `TableActionsRow` is that line with only its buttons (an empty list). `TableAddButton { label, onClick, compact? }` is the Add button for that line ("+ Add Document"; `compact` on the phone: just the +, named for screen readers and as a tooltip). No Figma component yet.

## Content
- **Card** `{ as?: 'section'|'div'|'article'|'li'|'aside', padding?: 'medium'|'large', gap?: 0|1|2|3|4 }` + element attrs — the plain content card (card fill, hairline border, 12px radius, children stacked; 16px padding and 8px gap by default, large = 24px). No Figma component yet.
- **AgentCard** `{ name?, children }` — agent speech bubble with the HouseCue symbol (also used in C09 chat).
- **UserBubble** `{ children }` — user chat message.
- **OptionCard** `{ title, description?, icon?, selected? }` + button attrs; put cards in a `role="radiogroup"`.
- **ImagePlaceholder** `{ label, height?=200 }`
- **DetailRow** `{ label, value, actionLabel?='Edit', onAction?, actionTo? }`
- **ListRow** `{ title, description?, icon?='check' }`
- **TaskRow** `{ title, meta?, icon?, tag?, tagTone?, onClick?, to? }`
- **ActionCard** `{ title, body?, meta?, status?, approveLabel?, editLabel?, rejectLabel?, onApprove?, onEdit?, onReject? }` — agent "needs your OK" card.
- **SetupChecklist** `{ title, completed, total, items: {id?,label,meta?,done?,onClick?}[], seeAllLabel?, onSeeAll? }`
- **TimelineStep** `{ state: 'done'|'current'|'upcoming', title, meta? }` — renders `<li>`; wrap in `<ol>`.
- **ChangeOrderCard** `{ title, body?, meta?, status?, approveLabel?, declineLabel?, onApprove?, onDecline? }`
- **HoldExplainer** `{ title, steps: ReactNode[] }`
- **StatTile** `{ label, value, meta? }`
- **SummaryTiles** `{ label, tiles: { key, label, value, meta?, empty?, action? }[], selected?, onSelect }` — StatTiles as buttons over a list, each filtering it (Tasks, Quotes, Projects). `action` tiles are highlighted, `empty` ones can’t be picked; four across, or two by two when narrow.
- **MetricRow** `{ label, value }`

## Quotes and money
- **QuoteRow** `{ network?: 'in-network'|'out-of-network', vendor, price, trustScore?, rating?, reviews?, nearby?, onNearbyClick?, details?, updated?, chooseLabel?, profileLabel?, onChoose?, onProfile? }`
- **QuoteStandingPanel** `{ state: 'standing'|'below-floor'|'locked'|'final-lost'|'final-won', metrics?, engagementTier?, … }` (vendor side)
- **CreditsMeter** `{ plan?: 'member'|'free', size?: 'full'|'compact', balance, level?, allowance?, note?, actionLabel?, onAction? }`
