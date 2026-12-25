import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { GUIDE_CREDIT_ID, logAuditEntry, useGuideState } from './_audit-data';
import './AD13-service-catalog-and-maintenance-templates.css';

/* ---------------- The catalog (same world as AD41 Guide suggestion review and AD16 System audit log) ---------------- */

type Field = 'schedule' | 'band' | 'parts' | 'safety';
const FIELD_LABEL: Record<Field, string> = { schedule: 'Schedule', band: 'DIY band', parts: 'Parts', safety: 'Safety note' };
/** The Change column wording for an admin edit of each field (Figma's rows use "Edited schedule", "Parts number") */
const FIELD_CHANGE: Record<Field, string> = { schedule: 'Edited schedule', band: 'Edited DIY band', parts: 'Parts number', safety: 'Safety note' };

type Service = {
  id: string;
  name: string;
  category: string;
  /** Values before any change in the log below */
  base: Partial<Record<Field, string>>;
  /** The DIY guide and the AD41 suggestions on it */
  guide?: { name: string; steps: number; suggestions: string[] };
};

const SERVICES: Service[] = [
  {
    id: 'water-heater-flush',
    name: 'Water heater flush',
    category: 'Plumbing',
    base: { schedule: 'Every 12 months', band: 'Safe' },
    guide: { name: 'Flush the water heater', steps: 6, suggestions: ['gs-0418'] },
  },
  {
    id: 'gas-relight',
    name: 'Gas water heater relight',
    category: 'Plumbing',
    base: { schedule: 'As needed', band: 'Caution', safety: '“Shut off gas first”' },
    guide: { name: 'Relight a gas water heater pilot', steps: 5, suggestions: [] },
  },
  {
    id: 'dryer-vent',
    name: 'Dryer vent cleaning',
    category: 'Appliances',
    base: { schedule: 'Not scheduled', band: 'Safe' },
    guide: { name: 'Clean the dryer vent', steps: 6, suggestions: ['gs-0398'] },
  },
  {
    id: 'ac-filter',
    name: 'AC filter change',
    category: 'HVAC',
    base: { schedule: 'Every 3 months', band: 'Safe', parts: 'AC filter 16x25x1 · MERV 8' },
    guide: { name: 'Replace HVAC filter', steps: 3, suggestions: ['gs-0421'] },
  },
  {
    id: 'ac-tune-up',
    name: 'AC tune-up',
    category: 'HVAC',
    base: { schedule: 'Every 12 months (spring)', band: 'Hard stop (filter change: safe)' },
  },
  {
    id: 'anode-check',
    name: 'Water heater anode check',
    category: 'Plumbing',
    base: { schedule: 'Every 3 years', band: 'Safe' },
    guide: { name: 'Water heater anode check', steps: 4, suggestions: ['gs-0415'] },
  },
  {
    id: 'gfci-test',
    name: 'GFCI outlet test',
    category: 'Electrical',
    base: { schedule: 'Every 6 months', band: 'Safe' },
    guide: { name: 'Test GFCI outlets', steps: 3, suggestions: ['gs-0409'] },
  },
  {
    id: 'hose-bibs',
    name: 'Hose bib winterizing',
    category: 'Plumbing',
    base: { schedule: 'Every 12 months (November)', band: 'Safe' },
    guide: { name: 'Winterize hose bibs', steps: 4, suggestions: ['gs-0427'] },
  },
  {
    id: 'grout-reseal',
    name: 'Shower grout reseal',
    category: 'Interior',
    base: { schedule: 'Every 12 months', band: 'Safe' },
    guide: { name: 'Reseal the shower grout', steps: 5, suggestions: ['gs-0423'] },
  },
];
const serviceById = (id: string) => SERVICES.find((s) => s.id === id)!;

const SCHEDULES = [
  'Every 3 months',
  'Every 6 months',
  'Every 6 months in hard-water areas',
  'Every 12 months',
  'Every 12 months (spring)',
  'Every 12 months (November)',
  'Every 3 years',
  'As needed',
  'Not scheduled',
];
const BANDS = ['Safe', 'Caution', 'Hard stop (filter change: safe)', 'Hard stop'];

/** A change in the Care Library audit log: the nightly ones Figma draws, then the admin's own edits this visit */
type Change = {
  id: string;
  night: string;
  service: string;
  field: Field;
  before: string;
  after: string;
  /** Change column */
  label: string;
  /** Item column */
  item: string;
  /** Before → after column */
  text: string;
  source: string;
  safety?: boolean;
  /** The panel under the row: heading and line (Figma's card for the safety row) */
  title: string;
  body: string;
  /** Admin Demo's rollback reason */
  demoReason: string;
};

/** Oldest first (values are worked out in this order); the table shows newest first */
const NIGHTLY: Change[] = [
  {
    id: 'c-1604',
    night: 'Nov 16',
    service: 'ac-filter',
    field: 'parts',
    before: 'AC filter 16x25x1 · MERV 8',
    after: 'AC filter 16x25x1 · MERV 11',
    label: 'Parts number',
    item: 'AC filter 16x25x1',
    text: 'MERV 8 → MERV 11',
    source: 'Care Library',
    title: 'Parts number · AC filter 16x25x1',
    body: 'The recommended filter changed from MERV 8 to MERV 11 in the parts list homeowners see.',
    demoReason: 'MERV 11 restricts airflow on older systems',
  },
  {
    id: 'c-1701',
    night: 'Nov 17',
    service: 'water-heater-flush',
    field: 'schedule',
    before: 'Every 12 months',
    after: 'Every 6 months in hard-water areas',
    label: 'Edited schedule',
    item: 'Water heater flush',
    text: 'Every 12 months → every 6 months in hard-water areas',
    source: 'Care Library',
    title: 'Edited schedule · water heater flush',
    body: 'Homes in hard-water areas now get the flush every 6 months instead of every 12.',
    demoReason: 'Hard-water areas not confirmed for every ZIP yet',
  },
  {
    id: 'c-1702',
    night: 'Nov 17',
    service: 'gas-relight',
    field: 'safety',
    before: '“Shut off gas first”',
    after: 'Removed',
    label: 'Safety note weakened',
    item: 'Gas water heater relight',
    text: '“Shut off gas first” → removed',
    source: 'Care Library',
    safety: true,
    title: 'Safety note weakened · gas water heater',
    body: '“Shut off gas first” was removed from the relight steps.',
    demoReason: 'Safety note must stay',
  },
  {
    id: 'c-1703',
    night: 'Nov 17',
    service: 'dryer-vent',
    field: 'schedule',
    before: 'Not scheduled',
    after: 'Every 12 months',
    label: 'New task',
    item: 'Dryer vent cleaning',
    text: '— → yearly',
    source: 'Care Library',
    title: 'New task · dryer vent cleaning',
    body: 'Dryer vent cleaning was added as a yearly task on homeowners’ calendars.',
    demoReason: 'Added without a guide review',
  },
];
const NIGHT = 'Nov 17';
const nightChanges = NIGHTLY.filter((c) => c.night === NIGHT);

/** Maintenance templates: which services a home of each kind gets on its calendar */
type Template = { id: string; name: string; meta: string; homes: string; services: string[] };
const TEMPLATES: Template[] = [
  {
    id: 'sf-gas',
    name: 'Single-family · gas water heater',
    meta: 'Phoenix and Tucson · default for gas homes',
    homes: '1,842',
    services: ['water-heater-flush', 'gas-relight', 'anode-check', 'ac-filter', 'ac-tune-up', 'dryer-vent', 'gfci-test', 'hose-bibs'],
  },
  {
    id: 'sf-electric',
    name: 'Single-family · electric water heater',
    meta: 'Phoenix and Tucson · default for all-electric homes',
    homes: '1,210',
    services: ['water-heater-flush', 'anode-check', 'ac-filter', 'ac-tune-up', 'dryer-vent', 'gfci-test', 'hose-bibs'],
  },
  {
    id: 'condo',
    name: 'Condo or townhome',
    meta: 'Roof, pool and exterior are the HOA’s',
    homes: '436',
    services: ['ac-filter', 'ac-tune-up', 'dryer-vent', 'gfci-test', 'grout-reseal'],
  },
];

/** AD41's GS-0418, as it lands on step 4 of Flush the water heater */
const GS_0418 = {
  current: 'Open the drain valve and let the water run until it is clear.',
  proposed: 'Turn the heater off and let the tank cool for at least 2 hours. Open the drain valve slowly — water above 120 °F can scald.',
};
const FLUSH_STEPS = [
  'Find the drain valve near the bottom of the tank.',
  'Attach a garden hose and run it to a floor drain or outside.',
  'Close the cold-water supply valve on top of the tank.',
  null,
  'Close the drain valve, open the cold-water supply and let the tank refill.',
  'Turn the heater back on.',
];

/* ---------------- What the admin changes this visit (session, so AD16 and this page agree) ---------------- */

type Edit = { id: string; service: string; field: Field; before: string; after: string; reason: string };
type CatalogState = {
  /** Change ID → rollback reason */
  rolledBack: Record<string, string>;
  edits: Edit[];
  /** Template ID → its services after an edit */
  templates: Record<string, string[]>;
};
const KEY = 'hc-admin-catalog';
const signal = createSignal();
const emptyState: CatalogState = { rolledBack: {}, edits: [], templates: {} };
const read = (): CatalogState => ({ ...emptyState, ...loadJson<Partial<CatalogState>>('session', KEY, {}) });
function update(change: (s: CatalogState) => CatalogState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}
function useCatalog() {
  signal.useChanges();
  return read();
}

const editToChange = (e: Edit): Change => {
  const s = serviceById(e.service);
  return {
    id: e.id,
    night: 'Nov 18',
    service: e.service,
    field: e.field,
    before: e.before,
    after: e.after,
    label: FIELD_CHANGE[e.field],
    item: s.name,
    text: `${e.before} → ${e.after}`,
    source: 'Admin (you)',
    title: `${FIELD_CHANGE[e.field]} · ${s.name.toLowerCase()}`,
    body: `Your edit, applies tonight. Reason: ${e.reason}`,
    demoReason: 'Undo my edit',
  };
};

/** A service's value now: its base, then every change that wasn't rolled back, oldest first */
function valueOf(service: Service, field: Field, changes: Change[], rolledBack: Record<string, string>) {
  let v = service.base[field];
  changes.forEach((c) => {
    if (c.service === service.id && c.field === field && !rolledBack[c.id]) v = c.after;
  });
  return v;
}

type Tab = 'audit' | 'catalog' | 'templates';
const TABS: { key: Tab; label: string }[] = [
  { key: 'audit', label: 'Care Library audit log' },
  { key: 'catalog', label: 'Service catalog' },
  { key: 'templates', label: 'Maintenance templates' },
];

type ServiceForm = { service: string; values: Partial<Record<Field, string>>; reason: string };
type TemplateForm = { template: string; services: string[]; reason: string };

/**
 * AD13 Service catalog and maintenance templates — Figma web 215:6227 (J4 Admin, AW13). The Care Library: what changed
 * in the nightly run (and rolling it back), the services with their schedules, DIY bands, parts and guides, and the
 * maintenance templates that put them on homeowners' calendars. AD41 Guide suggestion review is drawn as a panel on this
 * page. Nav: Platform, as Figma highlights.
 * Review change: Figma's h1 is "Care Library audit log" while its breadcrumb names the page "Service catalog and
 * maintenance templates". The h1 is the page name; "Care Library audit log" is the first of three underline tabs
 * (Care Library audit log · Service catalog · Maintenance templates), so the catalog and templates the page is named for
 * have somewhere to live (Figma draws only the log). ?tab=catalog / ?tab=templates open the others.
 * Review change (redesign for the ~726px content column): Figma's five columns (Night, Change, Item, Before → after,
 * Source) are four: the Item cell carries the change under it (the "Safety note weakened" pill stays a pill). Figma's
 * card under the table (the safety change, Reason, Roll back this change) opens under its own row; every row opens
 * one. The safety row is open on arrival, as Figma draws it.
 * Review change (actions, Figma draws the buttons only): Reason starts blank (Admin Demo on the helper menu fills
 * Figma's "Safety note must stay"); Roll back this change needs it, marks the row Rolled back, reverts the value in
 * the Service catalog and logs it to the System audit log (Rollbacks and Care Library). "Roll back night of Nov 17"
 * opens a confirm with a reason above the table and rolls back every Nov 17 change still applied, as one log entry.
 * Note: AD16 already shows a seeded rollback of the gas relight change (AL-77226, Priya N., Nov 17 22:10); Figma
 * draws the change as still open here, so it stays open and rolling it back logs a new entry.
 * Review change: the Proof spec card (AC tune-up, synced from Job Standards) keeps Figma's place above the log; its
 * three rows sit side by side.
 * Review change: the Service catalog tab lists the nine services (service with category · DIY band under it, schedule,
 * guide with its pending suggestions). A row opens under itself with the values, the guide and Edit: Schedule and DIY
 * band (selects), Parts, and a required Reason; Save needs a change and logs a Care Library entry, adds a "Nov 18 ·
 * Admin (you)" row to the log (which can be rolled back like the nightly ones) and shows a banner. Flush the water
 * heater shows its six steps with step 4 as AD41's GS-0418 left it: Copperwick Pipe Co.'s text and credit while
 * pending, Maria G.'s text and "Thanks to Maria G." once published (with a log row and a link to the credit removal,
 * AL-77213, on AD16).
 * Review change: the Maintenance templates tab lists three templates (homes using each, tasks); a template opens with
 * a checkbox per service and a required Reason; Save logs it. Reminder copy links to Content and notification
 * templates (AD18, ?from=catalog), the page whose Figma breadcrumb names this one.
 * Review change: an info banner counts the guide suggestions waiting (from AD41's decisions) and opens Guide
 * suggestion review (?from=catalog); arriving from AD41 (?from=guides) opens the Service catalog tab on Water heater
 * flush. Figma's breadcrumb parent ("Feature flags and app config") follows ?from= like every admin page.
 * Review change: "calendars (C11, C12)" in the footnote becomes "Plan calendars" (screen codes aren’t UI copy).
 */
export default function ServiceCatalogAndMaintenanceTemplates(_: ScreenProps) {
  const [params] = useSearchParams();
  const crumb = useAdminCrumb('Service catalog and maintenance templates');
  const catalog = useCatalog();
  const guides = useGuideState();
  const fromGuides = params.get('from') === 'guides';
  const askedTab = params.get('tab') as Tab | null;

  const [tab, setTab] = useState<Tab>(askedTab && TABS.some((t) => t.key === askedTab) ? askedTab : fromGuides ? 'catalog' : 'audit');
  const [openChange, setOpenChange] = useState<string | null>('c-1702');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [nightForm, setNightForm] = useState<{ reason: string; error: boolean } | null>(null);
  const [openService, setOpenService] = useState<string | null>(params.get('service') ?? (fromGuides ? 'water-heater-flush' : null));
  const [serviceForm, setServiceForm] = useState<ServiceForm | null>(null);
  const [openTemplate, setOpenTemplate] = useState<string | null>(null);
  const [templateForm, setTemplateForm] = useState<TemplateForm | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const changes: Change[] = [...NIGHTLY, ...catalog.edits.map(editToChange)];
  const value = (s: Service, f: Field) => valueOf(s, f, changes, catalog.rolledBack);
  const gs = guides.guides['gs-0418'];
  const pendingIds = SERVICES.flatMap((s) => s.guide?.suggestions ?? []).filter((id) => !guides.guides[id]);
  const nightOpen = nightChanges.filter((c) => !catalog.rolledBack[c.id]);
  const templateServices = (t: Template) => catalog.templates[t.id] ?? t.services;

  /* ---------- Admin Demo (helper menu): fills the form that's open ---------- */
  const demo = (() => {
    if (nightForm) return () => setNightForm({ reason: 'Nightly import on Nov 17 skipped the safety review', error: false });
    if (tab === 'audit' && openChange && !catalog.rolledBack[openChange]) {
      const c = changes.find((x) => x.id === openChange);
      if (c) return () => {
        setReasons({ ...reasons, [c.id]: c.demoReason });
        setReasonError(null);
      };
    }
    if (tab === 'catalog' && serviceForm) {
      const s = serviceById(serviceForm.service);
      const now = value(s, 'schedule');
      return () =>
        setServiceForm({
          ...serviceForm,
          values: { ...serviceForm.values, schedule: now === 'Every 6 months' ? 'Every 12 months' : 'Every 6 months' },
          reason: 'Manufacturer guide updated for Phoenix-area hard water',
        });
    }
    if (tab === 'templates' && templateForm) {
      const has = templateForm.services.includes('grout-reseal');
      return () =>
        setTemplateForm({
          ...templateForm,
          services: has ? templateForm.services.filter((x) => x !== 'grout-reseal') : [...templateForm.services, 'grout-reseal'],
          reason: has ? 'Grout reseal moves to the bathroom add-on' : 'Every home has a shower; members asked for the reminder',
        });
    }
    return null;
  })();
  useDemoActions(demo ? [{ label: 'Admin Demo', onClick: demo }] : []);

  const switchTab = (t: Tab) => {
    setTab(t);
    setNote(null);
    setNightForm(null);
  };

  /* ---------- Rollbacks ---------- */
  const rollBack = (c: Change) => {
    const reason = (reasons[c.id] ?? '').trim();
    if (!reason) {
      setReasonError(c.id);
      return;
    }
    update((s) => ({ ...s, rolledBack: { ...s.rolledBack, [c.id]: reason } }));
    logAuditEntry({
      action: 'Rolled back change',
      object: `Care Library · ${c.item}`,
      reason,
      kinds: ['rollbacks', 'care-library'],
      tag: { label: 'Care Library', tone: 'info' },
      details: [
        ['Change', `${c.label} (night of ${c.night})`],
        ['Before → after', c.text],
        ['Now', c.before],
      ],
      links: [{ label: 'Open the Service catalog', to: adminPath('AD13', '?from=system-audit') }],
    });
    setOpenChange(null);
    setNote(`Rolled back: ${c.label.toLowerCase()} on ${c.item}. It reverts in tonight’s run, and on homeowners’ Plan calendars. Logged to the System audit log.`);
  };

  const rollBackNight = () => {
    if (!nightForm) return;
    const reason = nightForm.reason.trim();
    if (!reason) {
      setNightForm({ ...nightForm, error: true });
      return;
    }
    const ids = nightOpen.map((c) => c.id);
    update((s) => ({ ...s, rolledBack: { ...s.rolledBack, ...Object.fromEntries(ids.map((id) => [id, reason])) } }));
    logAuditEntry({
      action: `Rolled back night of ${NIGHT}`,
      object: `Care Library · ${nightOpen.length} ${nightOpen.length === 1 ? 'change' : 'changes'}`,
      reason,
      kinds: ['rollbacks', 'care-library'],
      tag: { label: 'Care Library', tone: 'info' },
      details: nightOpen.map((c) => [c.item, c.text] as [string, string]),
      links: [{ label: 'Open the Service catalog', to: adminPath('AD13', '?from=system-audit') }],
    });
    setNightForm(null);
    setOpenChange(null);
    setNote(`Rolled back the night of ${NIGHT}: ${nightOpen.length} ${nightOpen.length === 1 ? 'change reverts' : 'changes revert'} in tonight’s run. Logged to the System audit log.`);
  };

  /* ---------- Service edits ---------- */
  const fieldsOf = (s: Service): Field[] => (['schedule', 'band', 'parts', 'safety'] as Field[]).filter((f) => f === 'schedule' || f === 'band' || s.base[f] !== undefined);
  const editableFields = (s: Service): Field[] => fieldsOf(s).filter((f) => f !== 'safety');
  const startEdit = (s: Service) =>
    setServiceForm({ service: s.id, values: Object.fromEntries(editableFields(s).map((f) => [f, value(s, f) ?? ''])), reason: '' });

  const saveService = (form: ServiceForm) => {
    const s = serviceById(form.service);
    const changed = editableFields(s).filter((f) => (form.values[f] ?? '').trim() !== (value(s, f) ?? ''));
    const reason = form.reason.trim();
    const base = catalog.edits.length;
    const edits: Edit[] = changed.map((f, i) => ({
      id: `e-${base + i + 1}`,
      service: s.id,
      field: f,
      before: value(s, f) ?? '',
      after: (form.values[f] ?? '').trim(),
      reason,
    }));
    update((st) => ({ ...st, edits: [...st.edits, ...edits] }));
    logAuditEntry({
      action: 'Edited service',
      object: `Care Library · ${s.name}`,
      reason,
      kinds: ['care-library'],
      tag: { label: 'Care Library', tone: 'info' },
      details: edits.map((e) => [FIELD_LABEL[e.field], `${e.before} → ${e.after}`] as [string, string]),
      links: [{ label: 'Open the Service catalog', to: adminPath('AD13', `?tab=catalog&service=${s.id}&from=system-audit`) }],
    });
    setServiceForm(null);
    setNote(`Saved ${s.name}: ${edits.map((e) => `${FIELD_LABEL[e.field].toLowerCase()} ${e.after}`).join(', ')}. Applies in tonight’s run. Logged to the System audit log and the Care Library audit log.`);
  };

  /* ---------- Template edits ---------- */
  const saveTemplate = (form: TemplateForm) => {
    const t = TEMPLATES.find((x) => x.id === form.template)!;
    const before = templateServices(t);
    const added = form.services.filter((x) => !before.includes(x)).map((x) => serviceById(x).name);
    const removed = before.filter((x) => !form.services.includes(x)).map((x) => serviceById(x).name);
    update((st) => ({ ...st, templates: { ...st.templates, [t.id]: SERVICES.map((s) => s.id).filter((id) => form.services.includes(id)) } }));
    logAuditEntry({
      action: 'Edited maintenance template',
      object: `Care Library · ${t.name}`,
      reason: form.reason.trim(),
      kinds: ['care-library'],
      tag: { label: 'Care Library', tone: 'info' },
      details: [
        ...(added.length ? [['Added', added.join(', ')] as [string, string]] : []),
        ...(removed.length ? [['Removed', removed.join(', ')] as [string, string]] : []),
        ['Homes using it', t.homes],
      ],
      links: [{ label: 'Open the Maintenance templates', to: adminPath('AD13', '?tab=templates&from=system-audit') }],
    });
    setTemplateForm(null);
    setNote(
      `Saved ${t.name}: ${[added.length ? `added ${added.join(', ')}` : '', removed.length ? `removed ${removed.join(', ')}` : ''].filter(Boolean).join('; ')}. ${t.homes} homes’ calendars update in tonight’s run. Logged to the System audit log.`,
    );
  };

  /* ---------- Rows of the log, newest first; GS-0418's publish on top when it happened ---------- */
  const logRows = [...changes].reverse();

  const changePanel = (c: Change) => {
    const done = catalog.rolledBack[c.id];
    return (
      <div className="hc-ad13-panel">
        <h3 className="hc-large-bold">{c.title}</h3>
        <p className="hc-medium">{c.body}</p>
        {done ? (
          <p className="hc-small hc-muted">Rolled back · reason: “{done}”. Now: {c.before}.</p>
        ) : (
          <>
            <Input
              label="Reason" required
              value={reasons[c.id] ?? ''}
              onValueChange={(r) => {
                setReasons({ ...reasons, [c.id]: r });
                setReasonError(null);
              }}
              error={reasonError === c.id ? 'Add a reason to roll back' : undefined}
            />
            <div className="hc-support-actions">
              <Button onClick={() => rollBack(c)}>Roll back this change</Button>
            </div>
          </>
        )}
        <p className="hc-small hc-muted">Rolled-back tasks revert on homeowners’ Plan calendars.</p>
      </div>
    );
  };

  const auditTab = (
    <>
      <Card gap={2}>
        <h2 className="hc-large-bold">Proof spec · AC tune-up (synced from Job Standards)</h2>
        <dl className="hc-ad13-spec">
          <div>
            <dt className="hc-small hc-muted">Spec</dt>
            <dd className="hc-medium">ac-tune-up v0.1 · 9 shots</dd>
          </div>
          <div>
            <dt className="hc-small hc-muted">DIY band</dt>
            <dd className="hc-medium">hard_stop (filter change: safe)</dd>
          </div>
          <div>
            <dt className="hc-small hc-muted">Permit</dt>
            <dd className="hc-medium">Phoenix: no for in-kind ≤ 5 tons · Tucson: yes for replacement</dd>
          </div>
        </dl>
      </Card>

      {nightForm && (
        <Card gap={3} className="hc-ad13-confirm">
          <h2 className="hc-large-bold">Roll back night of {NIGHT}?</h2>
          <ul className="hc-ad13-list">
            {nightOpen.map((c) => (
              <li key={c.id} className="hc-medium">
                {c.item}: {c.text}
              </li>
            ))}
          </ul>
          <p className="hc-small hc-muted">These revert in tonight’s run. Rolled-back tasks revert on homeowners’ calendars.</p>
          <Input
            label="Reason" required
            value={nightForm.reason}
            onValueChange={(r) => setNightForm({ reason: r, error: false })}
            error={nightForm.error ? 'Add a reason to roll back' : undefined}
          />
          <div className="hc-support-actions">
            <Button onClick={rollBackNight}>
              Roll back {nightOpen.length} {nightOpen.length === 1 ? 'change' : 'changes'}
            </Button>
            <Button variant="secondary" onClick={() => setNightForm(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad13-table">
          <thead>
            <tr>
              <th scope="col">Night</th>
              <th scope="col">Item · change</th>
              <th scope="col">Before → after</th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {gs?.kind === 'published' && (
              <tr>
                <td className="hc-admin-nowrap hc-ad13-strong">Nov 18</td>
                <th scope="row">
                  <span className="hc-admin-cell">
                    <span>Flush the water heater · step 4</span>
                    <span className="hc-small hc-muted">Guide step replaced</span>
                  </span>
                </th>
                <td>Copperwick Pipe Co.’s text → Maria G.’s suggestion</td>
                <td>
                  <Link className="hc-link" to={adminPath('AD41', '?suggestion=gs-0418&from=catalog')}>
                    Guide suggestion GS-0418
                  </Link>
                </td>
              </tr>
            )}
            {logRows.map((c) => {
              const expanded = openChange === c.id;
              const done = catalog.rolledBack[c.id];
              return (
                <Fragment key={c.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <td className="hc-admin-nowrap hc-ad13-strong">{c.night}</td>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad13-title"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad13-${c.id}`}
                        onClick={() => {
                          setOpenChange(expanded ? null : c.id);
                          setReasonError(null);
                        }}
                      >
                        <span>{c.item}</span>
                        <span className="hc-ad13-pills">
                          {c.safety ? <StatusPill label={c.label} tone="danger" /> : <span className="hc-small hc-muted">{c.label}</span>}
                          {done && <StatusPill label="Rolled back" tone="neutral" />}
                        </span>
                      </button>
                    </th>
                    <td className={done ? 'hc-ad13-struck' : undefined}>{c.text}</td>
                    <td className="hc-admin-nowrap">{c.source}</td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad13-${c.id}`} className="is-current hc-ad13-detail">
                      <td colSpan={4}>{changePanel(c)}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );

  const flushGuide = () => {
    const published = gs?.kind === 'published';
    const step4 = published ? (guides.wording['gs-0418'] ?? GS_0418.proposed) : GS_0418.current;
    return (
      <ol className="hc-ad13-steps">
        {FLUSH_STEPS.map((text, i) => (
          <li key={i} className="hc-medium">
            {text ?? (
              <>
                {step4}
                <sup>¹</sup>
                <span className="hc-small hc-muted hc-ad13-credit">¹ {published ? 'Thanks to Maria G.' : 'Copperwick Pipe Co.'}</span>
              </>
            )}
          </li>
        ))}
      </ol>
    );
  };

  const suggestionPills = (s: Service) =>
    (s.guide?.suggestions ?? []).map((id) => {
      const d = guides.guides[id];
      const code = id.toUpperCase();
      return (
        <span key={id} className="hc-ad13-suggestion">
          <StatusPill label={d ? `${code} ${d.kind}` : `${code} pending`} tone={!d ? 'warning' : d.kind === 'published' ? 'success' : 'neutral'} />
          <Button size="small" variant="secondary" to={adminPath('AD41', `?suggestion=${id}&from=catalog`)}>
            {d ? `Open ${code}` : `Review ${code}`}
          </Button>
          {id === 'gs-0418' && d?.kind === 'published' && (
            <Link className="hc-link hc-small" to={adminPath('AD16', '?state=guide-credit&from=catalog')}>
              Copperwick Pipe Co.’s credit removed ({GUIDE_CREDIT_ID})
            </Link>
          )}
        </span>
      );
    });

  const servicePanel = (s: Service) => {
    const form = serviceForm?.service === s.id ? serviceForm : null;
    const fields = fieldsOf(s);
    const changed = form ? editableFields(s).filter((f) => (form.values[f] ?? '').trim() !== (value(s, f) ?? '')) : [];
    return (
      <div className="hc-ad13-panel">
        <dl className="hc-support-kv">
          {fields.map((f) => (
            <div key={f}>
              <dt>{FIELD_LABEL[f]}</dt>
              <dd>{value(s, f)}</dd>
            </div>
          ))}
          <div>
            <dt>Guide</dt>
            <dd>{s.guide ? `${s.guide.name} · ${s.guide.steps} steps` : 'None: pro only'}</dd>
          </div>
        </dl>
        {s.id === 'water-heater-flush' && flushGuide()}
        {s.guide && s.guide.suggestions.length > 0 && <div className="hc-ad13-suggestions">{suggestionPills(s)}</div>}
        {form ? (
          <div className="hc-ad13-form">
            <div className="hc-support__grid2">
              <Select
                label="Schedule"
                options={SCHEDULES.map((x) => ({ value: x, label: x }))}
                value={form.values.schedule ?? ''}
                onValueChange={(v) => setServiceForm({ ...form, values: { ...form.values, schedule: v } })}
              />
              <Select
                label="DIY band"
                options={BANDS.map((x) => ({ value: x, label: x }))}
                value={form.values.band ?? ''}
                onValueChange={(v) => setServiceForm({ ...form, values: { ...form.values, band: v } })}
              />
            </div>
            {fields.includes('parts') && (
              <Input label="Parts" value={form.values.parts ?? ''} onValueChange={(v) => setServiceForm({ ...form, values: { ...form.values, parts: v } })} />
            )}
            <Input label="Reason" required type="multiline" placeholder="Why this changes" value={form.reason} onValueChange={(r) => setServiceForm({ ...form, reason: r })} />
            <p className="hc-small hc-muted">Applies in tonight’s run with no pre-publish approval · logged to the System audit log.</p>
            <div className="hc-ad13-form__actions">
              {!changed.length && <p className="hc-small hc-muted">Change a value to save.</p>}
              <div className="hc-support-actions">
                <Button variant="secondary" onClick={() => setServiceForm(null)}>
                  Cancel
                </Button>
                <Button disabled={!changed.length || !form.reason.trim()} onClick={() => saveService(form)}>
                  Save
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="hc-support-actions">
            <Button variant="secondary" onClick={() => startEdit(s)}>
              Edit
            </Button>
          </div>
        )}
      </div>
    );
  };

  const catalogTab = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad13-table">
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Schedule</th>
            <th scope="col">Guide</th>
          </tr>
        </thead>
        <tbody>
          {SERVICES.map((s) => {
            const expanded = openService === s.id;
            const pending = (s.guide?.suggestions ?? []).filter((id) => !guides.guides[id]).length;
            return (
              <Fragment key={s.id}>
                <tr className={expanded ? 'is-current' : undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-admin-cell hc-ad13-title"
                      aria-expanded={expanded}
                      aria-controls={`hc-ad13-${s.id}`}
                      onClick={() => {
                        setOpenService(expanded ? null : s.id);
                        setServiceForm(null);
                      }}
                    >
                      <span>{s.name}</span>
                      <span className="hc-small hc-muted">
                        {s.category} · {value(s, 'band')}
                      </span>
                    </button>
                  </th>
                  <td>{value(s, 'schedule')}</td>
                  <td>
                    <span className="hc-admin-cell">
                      <span>{s.guide?.name ?? 'Pro only'}</span>
                      {pending > 0 && <span className="hc-small hc-muted">{pending} suggestion pending</span>}
                    </span>
                  </td>
                </tr>
                {expanded && (
                  <tr id={`hc-ad13-${s.id}`} className="is-current hc-ad13-detail">
                    <td colSpan={3}>{servicePanel(s)}</td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const templatePanel = (t: Template) => {
    const form = templateForm?.template === t.id ? templateForm : null;
    const now = templateServices(t);
    if (!form)
      return (
        <div className="hc-ad13-panel">
          <ul className="hc-ad13-list">
            {now.map((id) => (
              <li key={id} className="hc-medium">
                {serviceById(id).name} · {value(serviceById(id), 'schedule')}
              </li>
            ))}
          </ul>
          <div className="hc-support-actions">
            <Button variant="secondary" onClick={() => setTemplateForm({ template: t.id, services: now, reason: '' })}>
              Edit
            </Button>
          </div>
        </div>
      );
    const changed = form.services.length !== now.length || form.services.some((x) => !now.includes(x));
    return (
      <div className="hc-ad13-panel">
        <fieldset className="hc-ad13-checks">
          <legend className="hc-medium-semibold">Tasks on the calendar</legend>
          {SERVICES.map((s) => (
            <Checkbox
              key={s.id}
              label={`${s.name} · ${value(s, 'schedule')}`}
              checked={form.services.includes(s.id)}
              onChange={(e) =>
                setTemplateForm({ ...form, services: e.target.checked ? [...form.services, s.id] : form.services.filter((x) => x !== s.id) })
              }
            />
          ))}
        </fieldset>
        <Input label="Reason" required type="multiline" placeholder="Why this changes" value={form.reason} onValueChange={(r) => setTemplateForm({ ...form, reason: r })} />
        <p className="hc-small hc-muted">{t.homes} homes use this template. Their calendars update in tonight’s run.</p>
        <div className="hc-ad13-form__actions">
          {!changed && <p className="hc-small hc-muted">Tick or untick a task to save.</p>}
          <div className="hc-support-actions">
            <Button variant="secondary" onClick={() => setTemplateForm(null)}>
              Cancel
            </Button>
            <Button disabled={!changed || !form.reason.trim()} onClick={() => saveTemplate(form)}>
              Save
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const templatesTab = (
    <>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad13-table">
          <thead>
            <tr>
              <th scope="col">Template</th>
              <th scope="col">Tasks</th>
              <th scope="col">Homes</th>
            </tr>
          </thead>
          <tbody>
            {TEMPLATES.map((t) => {
              const expanded = openTemplate === t.id;
              return (
                <Fragment key={t.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad13-title"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad13-${t.id}`}
                        onClick={() => {
                          setOpenTemplate(expanded ? null : t.id);
                          setTemplateForm(null);
                        }}
                      >
                        <span>{t.name}</span>
                        <span className="hc-small hc-muted">{t.meta}</span>
                      </button>
                    </th>
                    <td className="hc-admin-nowrap">{templateServices(t).length}</td>
                    <td className="hc-admin-nowrap">{t.homes}</td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad13-${t.id}`} className="is-current hc-ad13-detail">
                      <td colSpan={3}>{templatePanel(t)}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hc-small hc-muted">
        The reminder copy for these tasks (push, SMS and email) is in{' '}
        <Link className="hc-link" to={adminPath('AD18', '?from=catalog')}>
          Content and notification templates
        </Link>
        .
      </p>
    </>
  );

  return (
    <AdminPage
      active="platform"
      breadcrumb={crumb}
      title="Service catalog and maintenance templates"
      subtitle="Changes apply nightly with no pre-publish approval · roll back one change or a whole night"
      actions={
        <Button
          variant="secondary"
          disabled={!nightOpen.length}
          onClick={() => {
            setTab('audit');
            setNote(null);
            setNightForm({ reason: '', error: false });
          }}
        >
          Roll back night of {NIGHT}
        </Button>
      }
    >
      <Banner tone="info">
        {pendingIds.length
          ? `${pendingIds.length} guide ${pendingIds.length === 1 ? 'suggestion is' : 'suggestions are'} waiting for review. `
          : 'No guide suggestions are waiting. '}
        <Link to={adminPath('AD41', '?from=catalog')}>Open Guide suggestion review</Link>
      </Banner>

      <div className="hc-support-tabs" role="tablist" aria-label="Care Library">
        {TABS.map((t) => (
          <button
            key={t.key}
            id={`hc-ad13-tab-${t.key}`}
            type="button"
            role="tab"
            className="hc-support-tabs__tab hc-focus-ring"
            aria-selected={tab === t.key}
            aria-controls="hc-ad13-tabpanel"
            onClick={() => switchTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?filter=care-library&from=catalog')}>View in the System audit log</Link>
        </Banner>
      )}

      <div id="hc-ad13-tabpanel" role="tabpanel" aria-labelledby={`hc-ad13-tab-${tab}`} className="hc-support__stack">
        {tab === 'audit' ? auditTab : tab === 'catalog' ? catalogTab : templatesTab}
      </div>
    </AdminPage>
  );
}
