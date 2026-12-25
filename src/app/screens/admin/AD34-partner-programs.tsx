import { Fragment, useRef, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { logAuditEntry } from './_audit-data';
import './AD34-partner-programs.css';

type PartnerType = 'Inspector' | 'Realtor' | 'Warranty';
type FailedImport = { id: string; home: string; reason: string; date: string };
type Partner = {
  id: string;
  name: string;
  type: PartnerType;
  metro: 'Phoenix' | 'Tucson';
  since: string;
  /** Homes that joined through the partner this month (null: not counted, e.g. the warranty pilot) */
  homes: number | null;
  /** Per-home license ("$40/home") or "Pilot" */
  license: string;
  /** The connection fact: inspection software, closing handoff, warranty provider */
  link: [string, string];
  giftLink?: string;
  welcome: string;
  failed: FailedImport[];
  /** Extra facts (the pilot's end date) */
  extra?: [string, string][];
};

/** Figma's three partners. Desert Home Inspections is the partner homeowners meet on Partner welcome (C59, Tucson). */
const PARTNERS: Partner[] = [
  {
    id: 'dhi',
    name: 'Desert Home Inspections',
    type: 'Inspector',
    metro: 'Tucson',
    since: 'Mar 2026',
    homes: 42,
    license: '$40/home',
    link: ['Inspection software', 'Connected'],
    giftLink: 'housecue.example/g/DHI-2026',
    welcome: 'A gift from Desert Home Inspections',
    failed: [
      { id: 'f1', home: '2215 N Campbell Ave, Tucson', reason: 'Report PDF could not be read', date: 'Nov 9' },
      { id: 'f2', home: '7820 E Speedway Blvd, Tucson', reason: 'No homeowner email on the report', date: 'Nov 14' },
    ],
  },
  {
    id: 'sr',
    name: 'Saguaro Realty',
    type: 'Realtor',
    metro: 'Phoenix',
    since: 'Jun 2026',
    homes: 18,
    license: '$40/home',
    link: ['Closing handoff', 'Manual upload'],
    giftLink: 'housecue.example/g/SR-2026',
    welcome: 'A gift from Saguaro Realty',
    failed: [],
  },
  {
    id: 'wp',
    name: 'Warranty pilot',
    type: 'Warranty',
    metro: 'Phoenix',
    since: 'Oct 2026',
    homes: null,
    license: 'Pilot',
    link: ['Warranty provider', 'Claims by email (pilot)'],
    welcome: '',
    failed: [],
    extra: [['Pilot ends', 'Jan 31, 2027']],
  },
];

/* ---------------- This visit's changes (session storage, so they survive a trip to another page) ---------------- */

type Saved = { welcome: Record<string, string>; retried: string[]; added: Partner[] };
const KEY = 'hc-admin-ad34';
const signal = createSignal();
const read = (): Saved => ({ welcome: {}, retried: [], added: [], ...loadJson<Partial<Saved>>('session', KEY, {}) });
const write = (next: Saved) => {
  saveJson('session', KEY, next);
  signal.emit();
};

const perHome = (license: string) => Number(/^\$(\d+)\/home$/.exec(license)?.[1] ?? 0);
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

type Form = { name: string; type: string; metro: string; license: string };
const BLANK: Form = { name: '', type: '', metro: '', license: '' };
const TYPES: PartnerType[] = ['Inspector', 'Realtor', 'Warranty'];
const LICENSES = ['$40/home', 'Pilot'];

/**
 * AD34 Partner programs — Figma web 215:6964 (J4 Admin, Settings). Inspector and realtor partners who give homeowners
 * HouseCue through a gift link, and pay a per-home license. Homeowners who follow a gift link see the partner's welcome
 * text on Partner welcome (C59) and the inspection report import (C60). Nav: Platform, as Figma highlights it.
 * Review change (redesign for the ~726px content column): Figma draws the table (Partner, Type, Homes this month,
 * License) with the selected partner's card in a 440px column beside it. Here a partner opens under its own row (the
 * first starts open, as drawn): the logo and welcome text on the left, the facts (Inspection software, Gift link,
 * Failed imports) on the right, then Copy gift link and See failed imports. A muted line under each partner gives its
 * metro and start month.
 * Review change: three tiles (not in Figma), counted from the rows: partners, homes this month and this month's license
 * fees (homes × the per-home license).
 * Review change: the buttons do something. Copy gift link copies it and says so. See failed imports lists the imports
 * that failed under the facts, each with Retry (the count goes down). The welcome text is editable: Save welcome text
 * appears once it changes, and the change is logged to the System audit log.
 * Review change: Add partner (header, as drawn) opens a short form under the tiles (Partner name, Type, Metro,
 * License), blank until Admin Demo fills it. Create adds the partner with a new gift link and 0 homes, opens it, and
 * logs it to the System audit log.
 * Review change: the warranty pilot has no gift link, so its row shows the provider and the pilot's end date, no buttons.
 * Review change: Figma's breadcrumb parent is Reports and exports; the page follows ?from= like every admin page (from
 * Reports and exports it reads as drawn). An "Other partner settings" card links Affiliate partners and Data licensing
 * (?from=partners).
 */
export default function PartnerPrograms(_: ScreenProps) {
  signal.useChanges();
  const store = read();
  const [open, setOpen] = useState<string | null>(PARTNERS[0].id);
  const [showFailed, setShowFailed] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Form>(BLANK);
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const partners = [...PARTNERS, ...store.added].map((p) => ({
    ...p,
    welcome: store.welcome[p.id] ?? p.welcome,
    failed: p.failed.filter((f) => !store.retried.includes(f.id)),
  }));
  const counted = partners.filter((p) => p.homes !== null);
  const homes = counted.reduce((n, p) => n + (p.homes ?? 0), 0);
  const fees = counted.reduce((n, p) => n + (p.homes ?? 0) * perHome(p.license), 0);
  const withLinks = partners.filter((p) => p.giftLink).length;

  useDemoActions(adding ? [{ label: 'Admin Demo', onClick: () => setForm({ name: 'Catalina Home Inspections', type: 'Inspector', metro: 'Tucson', license: '$40/home' }) }] : []);

  const name = form.name.trim();
  const errors = {
    name: !name ? 'Enter the partner’s name' : partners.some((p) => p.name.toLowerCase() === name.toLowerCase()) ? 'That partner is already here' : undefined,
    type: !form.type ? 'Choose a type' : undefined,
    metro: !form.metro ? 'Choose a metro' : undefined,
    license: !form.license ? 'Choose a license' : undefined,
  };
  const valid = !errors.name && !errors.type && !errors.metro && !errors.license;

  const closeForm = () => {
    setAdding(false);
    setForm(BLANK);
    setTried(false);
  };

  const create = () => {
    setTried(true);
    if (!valid) return;
    const type = form.type as PartnerType;
    const code = name
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 4);
    const id = `n${Date.now()}`;
    const partner: Partner = {
      id,
      name,
      type,
      metro: form.metro as Partner['metro'],
      since: 'Nov 2026',
      homes: form.license === 'Pilot' ? null : 0,
      license: form.license,
      link: type === 'Inspector' ? ['Inspection software', 'Not connected yet'] : type === 'Realtor' ? ['Closing handoff', 'Manual upload'] : ['Warranty provider', 'Claims by email (pilot)'],
      giftLink: type === 'Warranty' ? undefined : `housecue.example/g/${code}-2026`,
      welcome: type === 'Warranty' ? '' : `A gift from ${name}`,
      failed: [],
    };
    write({ ...store, added: [...store.added, partner] });
    logAuditEntry({
      action: 'Added partner',
      object: `${name} · ${type}`,
      reason: 'New partner program',
      kinds: [],
      details: [
        ['Partner', `${name} · ${type} · ${partner.metro}`],
        ['License', form.license],
        ['Gift link', partner.giftLink ?? 'None'],
      ],
      links: [{ label: 'Open Partner programs', to: adminPath('AD34', '?from=system-audit') }],
    });
    setNote(`Added ${name}. ${partner.giftLink ? `Its gift link is ${partner.giftLink}.` : 'It has no gift link.'} The change is in the System audit log.`);
    setOpen(id);
    closeForm();
  };

  const saveWelcome = (p: Partner, text: string) => {
    write({ ...store, welcome: { ...store.welcome, [p.id]: text } });
    logAuditEntry({
      action: 'Changed welcome text',
      object: p.name,
      reason: 'Partner welcome text',
      kinds: [],
      details: [
        ['Before', p.welcome],
        ['After', text],
        ['Shown on', 'Partner welcome, for homes that join through the gift link'],
      ],
      links: [{ label: 'Open Partner programs', to: adminPath('AD34', '?from=system-audit') }],
    });
    setDrafts(({ [p.id]: _drop, ...rest }) => rest);
    setNote(`Saved the welcome text for ${p.name}. Homes that join through the gift link see it from now on. The change is in the System audit log.`);
  };

  const retry = (p: Partner, f: FailedImport) => {
    write({ ...store, retried: [...store.retried, f.id] });
    setNote(`Retried the import for ${f.home}: imported. The homeowner gets the report in their home record.`);
    if (p.failed.length === 1) setShowFailed(null);
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Partner programs')}
      title="Partner programs"
      subtitle="Inspector and realtor partners · gift links · per-home licenses"
      actions={
        <Button
          onClick={() => {
            setAdding(true);
            requestAnimationFrame(() => {
              formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              formRef.current?.querySelector('input')?.focus({ preventScroll: true });
            });
          }}
        >
          Add partner
        </Button>
      }
    >
      <div className="hc-support__grid3">
        <StatTile label="Partners" value={partners.length} meta={`${withLinks} with gift links`} />
        <StatTile label="Homes this month" value={homes} meta="Joined through gift links · Nov" />
        <StatTile label="License fees" value={money(fees)} meta="This month · per home" />
      </div>

      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      {adding && (
        <div ref={formRef}>
          <Card gap={3} aria-labelledby="hc-ad34-form-title">
            <h2 id="hc-ad34-form-title" className="hc-large-bold">
              Add partner
            </h2>
            <div className="hc-support__grid2">
              <Input label="Partner name" required value={form.name} onValueChange={(v) => setForm({ ...form, name: v })} error={tried ? errors.name : undefined} />
              <Select
                label="Type" required
                placeholder="Choose"
                value={form.type}
                onValueChange={(v) => setForm({ ...form, type: v })}
                options={TYPES.map((t) => ({ value: t, label: t }))}
                error={tried ? errors.type : undefined}
              />
              <Select
                label="Metro" required
                placeholder="Choose"
                value={form.metro}
                onValueChange={(v) => setForm({ ...form, metro: v })}
                options={['Phoenix', 'Tucson'].map((m) => ({ value: m, label: m }))}
                error={tried ? errors.metro : undefined}
              />
              <Select
                label="License" required
                placeholder="Choose"
                value={form.license}
                onValueChange={(v) => setForm({ ...form, license: v })}
                options={LICENSES.map((l) => ({ value: l, label: l }))}
                error={tried ? errors.license : undefined}
              />
            </div>
            <div className="hc-support-actions">
              <Button onClick={create}>Create</Button>
              <Button variant="secondary" onClick={closeForm}>
                Cancel
              </Button>
            </div>
          </Card>
        </div>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Partner</th>
              <th scope="col">Type</th>
              <th scope="col">Homes this month</th>
              <th scope="col">License</th>
            </tr>
          </thead>
          <tbody>
            {partners.map((p) => {
              const expanded = open === p.id;
              const draft = drafts[p.id] ?? p.welcome;
              const changed = draft.trim() !== p.welcome && !!draft.trim();
              const facts: [string, string][] = [
                p.link,
                ...(p.giftLink ? ([['Gift link', p.giftLink]] as [string, string][]) : []),
                ...(p.giftLink ? ([['Failed imports', `${p.failed.length} this month`]] as [string, string][]) : []),
                ...(p.extra ?? []),
              ];
              return (
                <Fragment key={p.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad34-open"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad34-${p.id}`}
                        onClick={() => {
                          setOpen(expanded ? null : p.id);
                          setShowFailed(null);
                        }}
                      >
                        <span>{p.name}</span>
                        <span className="hc-small hc-muted">
                          {p.metro} · since {p.since}
                        </span>
                      </button>
                    </th>
                    <td>{p.type}</td>
                    <td className="hc-admin-nowrap">{p.homes ?? '—'}</td>
                    <td className="hc-admin-nowrap">{p.license}</td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad34-${p.id}`} className="hc-ad34-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad34-detail__body">
                          <h3 className="hc-large-bold">{p.name}</h3>
                          <div className="hc-support__grid2">
                            {p.giftLink ? (
                              <div className="hc-ad34-brand">
                                <ImagePlaceholder label="Logo" height={60} />
                                <Input label="Welcome text" required value={draft} onValueChange={(v) => setDrafts({ ...drafts, [p.id]: v })} />
                                {changed && (
                                  <div className="hc-support-actions">
                                    <Button size="small" onClick={() => saveWelcome(p, draft.trim())}>
                                      Save welcome text
                                    </Button>
                                    <Button size="small" variant="secondary" onClick={() => setDrafts(({ [p.id]: _drop, ...rest }) => rest)}>
                                      Cancel
                                    </Button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <p className="hc-small hc-muted">No gift link: pilot homes are added by the warranty provider, so there is no welcome page.</p>
                            )}
                            <dl className="hc-support-kv">
                              {facts.map(([k, v]) => (
                                <div key={k}>
                                  <dt>{k}</dt>
                                  <dd>{v}</dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                          {p.giftLink && (
                            <div className="hc-support-actions">
                              <Button
                                variant="secondary"
                                onClick={() => {
                                  navigator.clipboard?.writeText(`https://${p.giftLink}`).catch(() => undefined);
                                  setNote(`Copied ${p.giftLink}.`);
                                }}
                              >
                                Copy gift link
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={!p.failed.length}
                                aria-expanded={showFailed === p.id}
                                onClick={() => setShowFailed(showFailed === p.id ? null : p.id)}
                              >
                                {!p.failed.length ? 'No failed imports' : showFailed === p.id ? 'Hide failed imports' : 'See failed imports'}
                              </Button>
                            </div>
                          )}
                          {showFailed === p.id && p.failed.length > 0 && (
                            <ul className="hc-ad34-failed" aria-label={`Failed imports for ${p.name}`}>
                              {p.failed.map((f) => (
                                <li key={f.id}>
                                  <div className="hc-admin-cell">
                                    <span className="hc-medium-semibold">{f.home}</span>
                                    <span className="hc-small hc-muted">
                                      {f.date} · {f.reason}
                                    </span>
                                  </div>
                                  <Button size="small" variant="secondary" onClick={() => retry(p, f)}>
                                    Retry
                                  </Button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <Card gap={2}>
        <h2 className="hc-large-bold">Other partner settings</h2>
        <ul className="hc-ad34-related">
          <li>
            <Button variant="link" to={adminPath('AD28', '?from=partners')}>
              Affiliate partners
            </Button>
            <span className="hc-small hc-muted">Retail partners whose links the homeowner app uses for parts</span>
          </li>
          <li>
            <Button variant="link" to={adminPath('AD35', '?from=partners')}>
              Data licensing
            </Button>
            <span className="hc-small hc-muted">Anonymized datasets from opted-in homes only</span>
          </li>
        </ul>
      </Card>
    </AdminPage>
  );
}
