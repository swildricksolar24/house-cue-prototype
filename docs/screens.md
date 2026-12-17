# Building screens

How a Figma screen becomes a prototype screen. Read with `CLAUDE.md`.

## Where screens come from

The Figma file "Claude — House Cue" (`6kMDFUNggxvrwZN0ccl7FG`) draws every screen on batch pages (B1–B16, W2, W3) and lays them out in workflow order on journey pages (J1 Homeowner, J2 Vendor, J3 Support, J4 Admin, J5 Cross-role). Each screen has four frames — Mobile/Light, Mobile/Dark, Web/Light, Web/Dark — plus a note card and, for list screens, Empty / Loading / Error state frames. Dark frames only swap tokens, so code from the light frames.

`src/app/prototype/journeys.homeowner.json` lists every J1 step with its screen code, label and the Figma node of its mobile and web instance. Build from those nodes (`get_design_context` on the mobile node and on the web node).

## Files

- One file per screen code: `src/app/screens/<role>/<CODE>-<slug>.tsx` with a **default export**, e.g. `homeowner/C08-home-dashboard.tsx`. The registry finds it by file name; no other file needs editing.
- A screen reused in several journeys (C18, C20, C12, C13, C41, C04, C15, C91 …) is still one file. It receives `variant` (the journey step label, e.g. `"Job tracker (tenant, status only)"`) and switches on it.
- Screen-only CSS goes next to it as `<CODE>-<slug>.css` with classes prefixed `hc-<code>-` (e.g. `hc-c08-`). Prefer composing components over new CSS.
- Shared sample records live in `src/app/data/sample.ts` (home, systems, tasks, vendors). Data only one screen uses stays in that screen file. Do not edit `sample.ts` from parallel work; add local data instead.

## Anatomy

```tsx
import type { ScreenProps } from '../registry';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useFlow } from '../../prototype/flow';

export default function HomeDashboard({ variant }: ScreenProps) {
  const { device, screenState } = usePrototype(); // device: 'mobile' | 'web'; screenState: 'default' | 'empty' | 'loading' | 'error'
  const flow = useFlow(); // flow.goNext(), flow.goBack(), flow.go('C14'), flow.nextPath
  return device === 'mobile' ? <MobileShell …>…</MobileShell> : <WebShell …>…</WebShell>;
}
```

- **Mobile and web are two layouts of one screen.** Wrap the page in the shell that matches the Figma frame (see `src/app/shells/`): `MobileShell` (status bar, header or app bar, scrolling body, optional tab bar or bottom actions) and `WebShell` (248px side nav + content, or the onboarding/marketing top bar). Share the content pieces between both layouts; only the arrangement differs.
- **Web with the side menu (`WebShell` layout `app`): one centred column, max 800px** (set by the shell; don't widen it). Stack big side-by-side columns into one column in reading order: main content first, then what used to sit beside it. Fixed column widths (e.g. a 400px side panel) become full width. Small cards (stat tiles, a 2×2 of cards, chips, a card list) may stay side by side. Header rows (title + action button) stay as they are. Tables that don't fit 800px scroll sideways inside their own card; the page never scrolls sideways.
- **Navigation:** the primary CTA calls `flow.goNext()`. Back arrows call `flow.goBack()`. Links to another screen use `flow.go('<code>')`. Tab bar and side nav items link to their screens through the shells.
- **States:** if Figma draws Empty / Loading / Error frames for the screen (they sit next to it on its batch page), render them when `screenState` is set — use `StateBlock` and `SkeletonCard`. Branch frames on the J page (e.g. "Branch: No quotes") are states too: expose them through `screenState` or local UI state, whichever the flow needs.
- **Demo card shortcuts:** every step shows the demo card (with a Dark mode switch) (`src/app/prototype/DemoTools.tsx`). When a screen has something a reviewer must fill in or tick to get through, add a shortcut with `useDemoActions([{ label: 'Use Demo Account', onClick: … }])` — call it on every render; it can change with the screen's stage.
- **No dead buttons:** a control with nothing to do must be disabled. HC `Button` does this itself when it has no `onClick` / `to` / `href`; use `DetailRow actionDisabled` for actions Figma draws without a destination; add `disabled` to any plain `<button>` you leave without a handler. Never pass an empty handler like `() => {}`.
- **Interactive:** inputs accept typing, toggles toggle, tabs switch, sheets open and close. Nothing posts anywhere; keep state in the component.
- **Added photos can be removed or swapped:** anywhere a photo or image is added (an appliance photo, a label photo, claim or job photos, attachments), once it's there it has a Remove and a Replace (or, in a list of several, a Remove on each next to Add more). For a single photo use `PhotoDrop` (`screens/homeowner/_photo-drop.tsx`); for a list, the Add photos dialog in `_media-dialogs.tsx`.
- **A homeowner's properties: active, inactive or removed:** `prototype/properties.ts` keeps which are inactive (why, since when) and which were removed; `HomeContext` gives `homes` (all), `activeHomes` and `recordsHomeId` (the one property the sample rooms, appliances, plan, projects and documents belong to; the others start empty). Home pickers, the all-properties pages and the one-property menu use `activeHomes`. Your role at each property (Owner, Renter or Caregiver) comes from `getHomeRole`, changed with Change Role on Details; the property page shows type, role and status under its title. The confirmations are in `screens/homeowner/_property-status-dialogs.tsx`; at least one property always stays active.
- **Switching accounts:** one person can have more than one account (a home, a Pro business, a rental company). `shells/AccountSwitcher.tsx` shows them at the top of the web side menu (homeowner, landlord, pro; not tenants), in the phone-width ☰ menu and as a card at the top of the phone Account tab (C34, V24), with what's new on the others and a link to Choose an account for homes shared with you. The demo people can add the kind they don't have: Add your home (straight to Where's your home?) or Add a Pro business (V01 with their name, email and phone filled in). The added account (`prototype/newUser.ts` `addAccount`) starts empty like a new user's but belongs to the person signed in, and is new only on its own side of the app (`/pro/…` or `/homeowner/…`), so their first account keeps its sample data. One added account at a time; any sign-in or sign-out ends it.

- **Rental tools on the home account** (review change, not in Figma; `prototype/rentals.ts`, `screens/homeowner/_rental-tab.tsx`, `_rentals-page.tsx`): a property whose type includes Rental Property gets a **Rental** tab on its page (C95, after Documents; its count is the tenant requests waiting). It holds Units and tenants (as C82: Invite Tenant to a vacant unit, End Access or Cancel Invite, Add Unit), Tenant requests (as C86: over the property's approval limit they wait for Approve / Decline, under it the agent approves them), the Approval limit (one per property) and Move-out and turnover (as C87: a three-step checklist; Finish Turnover leaves the unit vacant). Maintenance only, no rent. Billing: like any home on the plan, plus $2 a month for each unit after the first. Taking Rental Property off a property with tenants, Mark as Inactive and Remove first say the tenants lose access, then end it. The Dashboard (C08) has a Rentals card when any active property is a rental; the web menu shows **Rentals** under Property once two or more are, a table of them (C95 `?all=rentals`). Managers, a business name and per-door billing stay with a rental company account (the landlord journey). Sample: 4410 Pine Ridge Rd, Jennifer Parker in the main house, a vacant Casita, the furnace request waiting.
- **Components first:** use the HC components in `src/components/` (Button, Input, Select, Checkbox, Radio, Switch, Banner, StatusPill, ListRow, DetailRow, TaskRow, OptionCard, AgentCard, QuoteRow, TimelineStep, CreditsMeter, …). Do not restyle them per screen. If a screen needs something the library lacks and it appears on more than one screen, report it instead of building it inline.
- **Tokens only:** colours, spacing, radius via `var(--hc-*)`; text via `.hc-h1…h4`, `.hc-large-bold`, `.hc-large`, `.hc-medium-semibold`, `.hc-medium`, `.hc-small`, `.hc-muted`, `.hc-link`.
- **Shared classes, not copies:** don't redefine these in a screen's CSS.
  - `.hc-visually-hidden` (tokens.css): text for screen readers only, e.g. the `<h1>` on a phone page whose app bar carries the title.
  - `.hc-focus-ring` (tokens.css): the keyboard focus ring for text links and small buttons; add it next to the element's own class.
  - `.hc-web` / `.hc-web__cols` / `.hc-web__col` (shells.css): the web page column (24px between sections), the main + side column row, and a column in it that takes the free width. Add a screen class beside them only for what differs, e.g. `className="hc-web__col hc-c08-side"` for a fixed-width side column. The pro screens use `ProCols` / `ProCol` instead.
  - Plain cards and chips are components, not classes: use `Card` and `Chip` / `ChipGroup` (docs/components.md). Add a screen class beside them only for what differs.
  - Text helpers live in `src/app/format.ts` (`plural`, `listJoin`, the dollar formats); month names come from `DatePicker` (`MONTHS`, `MONTHS_SHORT`). A prototype store keeps its state with `src/app/prototype/store.ts` (`loadJson` / `saveJson`, `createSignal`), not its own try/catch and listener set.
- **Copy:** use the Figma copy verbatim. Note cards on the batch pages are designer notes, not UI.

## Done means

1. `npx tsc --noEmit` passes.
2. The step renders at `http://localhost:5174/<user>/<journey>/<step>?device=mobile` (user = homeowner, landlord or tenant) and `?device=web`, and matches `get_screenshot` of the mobile and web nodes side by side.
3. Dark mode (Dark mode switch on the demo card) has no hardcoded colours showing. The prototype toolbar (device, screen state, Figma link) is hidden by default; add `?bar=1` to the address to show it.
4. The primary CTA moves to the next step.
