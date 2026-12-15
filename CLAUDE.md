# CLAUDE.md

This file guides Claude Code (claude.ai/code) when working in this repository.

## Project overview

House Cue is a clickable design prototype of HouseCue.ai, built from the Figma file "Claude — House Cue", with a Storybook that documents its components. It follows the same setup as the sibling `hub360` project.

- Figma source: [Claude — House Cue](https://www.figma.com/design/6kMDFUNggxvrwZN0ccl7FG/Claude--House-Cue), file key `6kMDFUNggxvrwZN0ccl7FG`. Pages: Cover & Index (screen inventory and batch table), Brand — Logo, Foundations (tokens, type, grids, HC/* components); then grouped by user with dividers and named "<User> · <topic> (<batch code>)": Journey pages J1–J5 (screens in workflow order), then Homeowner, Landlord & tenant, Vendor, Support & admin, Cross-role and Later pages (batches B1–B19 / W2 / W3: every screen as a section of labelled rows, Default then each state, each row Mobile light/dark → Web light/dark → note).
- Git remote: `origin` → https://github.com/swildricksolar24/house-cue-prototype (public), branch `main`
- Live site: every push to `main` runs `.github/workflows/pages.yml` (type check, then build) and publishes to GitHub Pages — prototype at https://swildricksolar24.github.io/house-cue-prototype/ (built with `APP_BASE=/house-cue-prototype/`; a copy of `index.html` is `404.html`, so deep links load) and Storybook at https://swildricksolar24.github.io/house-cue-prototype/storybook/. A type error stops the deploy.
- Built so far: all 49 HC components (plus three shared ones not in Figma yet: Chip, Card and Pagination) and every J1 Homeowner journey step (15 journeys, 119 steps, 101 screens, including C94 Your profile in the homeowner sign-up; C81 Property rules was removed, its rules live on the property page) in mobile and web. J2 Vendor (every screen, user `pro`, screens in `src/app/screens/vendor/`, Pro Demo in the shortcuts): the P0 pro sign-up and go-live journey (V27, V01 sign-up with business details, V02–V07, then V53 and V46) at /pro/sign-up/1–10; the sign-up itself is V01 only, which opens Today (V08, the pro's home; current pros land there too) where "Finish setting up" (also on Account, V24) opens the V07 go-live checklist and its setup steps (V02–V06, V53, V46) in the pro app; in the pro app, Today at /pro/today/1–2 (V08 Vendor home, the pro's home where Pro Demo signs in; V23 Notification center), Requests at /pro/requests/1–8 (V09, V10, V31, V61, V59, V60, V58, V30 signed-out web quote form), Jobs at /pro/jobs/1–14 (V11, V52, V49, V12, V13, V15, V33, V14, V34, V32, V57, V47 signed-out web job page, V20, V21), Earnings at /pro/earnings/1–7 (V16, V17, V18, V35, V50, V48 signed-out web payout setup, V66) and the Account pages at /pro/profile/1–25 (V24 Settings, the Account tab, then V22, V40, V38, V39, V37, V56, V54, V55, V28, V25, V42, V43, V44, V45, V51, V19, V36, V41, V29, V62, V63, V64, V65, V67; some sit under another nav section than the URL says). J3 Support (every screen, user `support`, web only: in phone view each page says the console is for computers; screens in `src/app/screens/support/`, console shell, breadcrumb helper and shared ticket data in `_console.tsx` and `_support-data.ts`; Support agent button on the Support team card): SS01 Staff sign-in and SS19 Policy acknowledgement at /support/sign-in/1–2; SS02 My queue, SS03 Ticket inbox, SS15 Escalations queue and SS12 Emergency dispatch board at /support/queue/1–4; SS04 Ticket detail, SS05 Live chats, SS06 Customer 360 (the People list from the nav, a record with ?person= or the ticket it came from), SS22 Privacy and opt-out log, SS07 Vendor 360, SS08 Job timeline (the Jobs list from the nav, a job's timeline with ?job=), SS23 Record cancellation, SS09 Dispute case workspace (the Disputes list from the nav, a case with ?case=), SS17 Warranty claims, SS20 Identity verification and SS21 Suspension or removal proposal at /support/cases/1–11; SS10 Refunds and credits, SS11 Agent conversation review and SS13 Macros at /support/tools/1–3; SS14 Help article editor and SS16 Support metrics at /support/content/1–2; SS25 Verification adjudication and SS08 (paused and resumed clock) at /support/verification/1–2. J4 Admin (user `admin`, web only, screens in `src/app/screens/admin/`, helpers `_admin.tsx` (AdminPage, useAdminCrumb, adminPath; reuses the support console's layout and CSS); Admin button on the Admins card; routes /admin/sign-in/1 (SS01), /admin/setup/1–2, /admin/platform/1, /admin/queues/1–5, /admin/cases/1–5, /admin/money/1–6, /admin/agent/1–6, /admin/settings/1–14, /admin/community/1) is being built in batches: batch 1 done (SS01, AD29, AD30, AD01, AD04, AD26, AD14, AD19, AD15, AD05, AD06), batch 2 done (AD02, AD27, AD09, AD07 with its AD33 and AD37 tabs, AD08, AD17, AD20); the rest show the not-coded placeholder. J5 Cross-role and Waves W2/W3 are not built.

## Commands

```bash
npm run dev                # prototype app on http://localhost:5174 (opens the landing page; journey map at /journeys)
npm run build              # type check + production build of the app to dist/
npm run storybook          # Storybook on http://localhost:6008
npm run build-storybook    # static build to storybook-static/
npm run typecheck          # tsc --noEmit
```

Ports 5174 / 6008 are chosen so House Cue can run next to hub360 (5173 / 6007). `.claude/launch.json` defines `app` and `storybook` for the preview pane.

## Structure

- `src/styles/tokens.css` — HouseCue Brand v2 tokens as `--hc-*` CSS variables (names match the Figma variables' code syntax), light + dark (`data-theme="dark"` on `<html>`), and the `.hc-*` text style classes. Values marked `[P]` are proposed in the Brand v2 palette note, not bound variables.
- `src/components/<Name>/` — one HC/* component each: `Name.tsx`, `Name.css`, `Name.stories.tsx`. Cheat sheet: `docs/components.md`.
- `src/app/prototype/` — prototype framework: journeys (`journeys.homeowner.json`, from the J1 page), routing per step (`/<user>/<journey>/<step>`, user = homeowner, landlord or tenant; the landlord and tenant journeys live at `/landlord/portfolio/<n>` and `/tenant/home/<n>`, shared screens keep the current user in the URL, old `/homeowner/landlord-portfolio/…` links redirect), `PrototypeContext` (theme, device, screen state from `?theme= ?device= ?state=`), `flow.tsx` (`useFlow()`: goNext / goBack / go(code, search?), e.g. go('C02', '?state=signin')), `PrototypeBar` (floating controls: theme, phone view, page loading, Sign out, and the fill-ins a page offers; the eight demo users (New homeowner / landlord / tenant / pro, who start empty, and the four Current users with the sample data; the helper menu shows its fill-ins as New <role> / Current <role>, screens register them as "<Role> Demo") are buttons in the role cards of the Who uses HouseCue pop-up (`shells/WhoUsesDialog.tsx`, opened by Get started; `demoUser.ts` `openDemoUser`); `newUser.ts` holds the new-user marker and the four new people, cleared by any sign-in or sign-out; `useNewUserState(state, roles)` turns a page's default state into its empty state for a new user), `branchStates.ts` (extra states per screen for the bar's menu), `JourneyMap` (the "Who uses HouseCue" page at /journeys, from the bar's ☰ button; / is the landing page itself, homeowner onboarding step 1, and /homeowner/onboarding/1 redirects there).
- `src/app/shells/` — `MobileShell` (status bar, header/app bar, body, tab bar or bottom actions) and `WebShell` (side nav or top bar + content); `navPaths.ts` maps nav items to journey screens.
- `src/app/screens/homeowner/<CODE>-<slug>.tsx` — one screen per Screen Inventory code, found by file name (no registry edits). Rules: `docs/screens.md`.
- `src/app/data/sample.ts` — shared placeholder data (invented names, Phoenix/Tucson addresses).

## Conventions

- Class names use the `hc-` prefix with BEM-style modifiers; screen CSS uses `hc-<code>-`.
- Style with the token variables, not hardcoded colours or sizes. Figma copy verbatim.
- Every component gets a story linked to its Figma node via `design: figma('<node-id>')` (`src/storybook/figma.ts`).
- Run `npm run typecheck` before committing.

## Known gaps

Patterns several screens rebuilt locally that should become shared components: segmented control, Dialog and bottom Sheet, data Table, chat composer. Also: TaskRow lacks a neutral tag tone, ListRow is not clickable, ActionCard always shows three buttons, no `mic` icon, MobileShell body gap is fixed at 16px. Many Figma frames still use an older secondary-button / input-label style (light border, muted label) that differs from the current HC/Button and HC/Input specs; the code follows the component specs.
