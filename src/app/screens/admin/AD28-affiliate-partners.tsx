import { Fragment, useRef, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { logAuditEntry } from './_audit-data';
import './AD28-affiliate-partners.css';

type Status = 'Active' | 'Paused';
type Affiliate = {
  id: string;
  name: string;
  categories: string;
  discount: string;
  status: Status;
  /** Where the part number goes: {part} */
  template: string;
};

/** Figma's three partners (placeholder names, as drawn) */
const AFFILIATES: Affiliate[] = [
  { id: 'a', name: 'Partner A', categories: 'Filters, HVAC', discount: '5%', status: 'Active', template: 'partnera.example/item/{part}?ref=housecue' },
  { id: 'b', name: 'Partner B', categories: 'Plumbing, appliance', discount: '10%', status: 'Active', template: 'partnerb.example/p/{part}?aff=HC' },
  { id: 'c', name: 'Partner C', categories: 'Pool', discount: '—', status: 'Paused', template: 'partnerc.example/search?q={part}&src=hc' },
];

/* ---------------- This visit's changes (session storage, so they survive a trip to another page) ---------------- */

type Saved = { changes: Record<string, Partial<Affiliate>>; added: Affiliate[] };
const KEY = 'hc-admin-ad28';
const signal = createSignal();
const read = (): Saved => ({ changes: {}, added: [], ...loadJson<Partial<Saved>>('session', KEY, {}) });
const write = (next: Saved) => {
  saveJson('session', KEY, next);
  signal.emit();
};

const PLACES = 'Task detail and the DIY coach';
const hasSlot = (t: string) => t.includes('{part}');
/** "400H · Fluidmaster" → the part number before the dot */
const partNumber = (s: string) => s.split('·')[0].trim();

type Form = { name: string; categories: string; discount: string };
const BLANK: Form = { name: '', categories: '', discount: '' };
type Test = { id: string; ok: boolean; url?: string; part?: string };

/**
 * AD28 Affiliate partners — Figma web 215:7145 (J4 Admin, Settings). Retail partners whose links the homeowner app uses
 * for parts (Task detail, C12, and the DIY coach); HouseCue sells no parts. Each partner has a link template with
 * {part} where the part number goes. Nav: Platform, as Figma highlights it.
 * Review change (redesign for the ~726px content column): Figma draws the table (Partner, Categories, Discount, Status)
 * with Add partner under it and, in a 440px column beside them, the "Partner B · link template" card and the note. Here
 * a partner opens under its own row (Partner B starts open, as drawn) with Figma's card: Link template, Test part and
 * model, Test link, Save. A muted line under each partner says where its links show. Figma's note sits under the table.
 * Review change: three tiles (not in Figma), counted from the rows: active, paused, and the categories that have a link.
 * Review change: Test part and model starts blank (Admin Demo fills Figma's "400H · Fluidmaster"). Test link builds the
 * link from the template and the part number and shows it; a template without {part} gets an error. Save appears in
 * use once the template changes, and logs the change to the System audit log.
 * Review change: the note's Pause is a button: each open partner has Pause (or Resume). Pausing removes its links from
 * Task detail and the DIY coach at once, as the note says; both log to the System audit log and show a banner.
 * Review change: Add partner (under the table, as drawn) opens a short form (Partner name, Categories, Discount), blank
 * until Admin Demo fills it. A new partner starts Paused with no link template; Resume needs a template with {part}.
 * Review change: the note's screen code "C12" becomes the page name, Task detail. Figma's breadcrumb parent is Partner
 * programs; the page follows ?from= (from Partner programs it reads as drawn). An "Other partner settings" card links
 * Partner programs and Data licensing (?from=affiliates).
 */
export default function AffiliatePartners(_: ScreenProps) {
  signal.useChanges();
  const store = read();
  const [open, setOpen] = useState<string | null>('b');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [testPart, setTestPart] = useState('');
  const [test, setTest] = useState<Test | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Form>(BLANK);
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const partners = [...AFFILIATES, ...store.added].map((a) => ({ ...a, ...store.changes[a.id] }));
  const active = partners.filter((a) => a.status === 'Active');
  const paused = partners.length - active.length;
  const categories = [...new Set(active.flatMap((a) => a.categories.split(',').map((c) => c.trim().toLowerCase())))];

  useDemoActions([
    adding
      ? { label: 'Admin Demo', onClick: () => setForm({ name: 'Partner D', categories: 'Irrigation, garden', discount: '5%' }) }
      : { label: 'Admin Demo', onClick: () => setTestPart('400H · Fluidmaster') },
  ]);

  const change = (a: Affiliate, patch: Partial<Affiliate>) => {
    if (store.added.some((x) => x.id === a.id)) write({ ...store, added: store.added.map((x) => (x.id === a.id ? { ...x, ...patch } : x)) });
    else write({ ...store, changes: { ...store.changes, [a.id]: { ...store.changes[a.id], ...patch } } });
  };
  const log = (action: string, a: Affiliate, reason: string, details: [string, string][]) =>
    logAuditEntry({
      action,
      object: a.name,
      reason,
      kinds: [],
      details: [['Partner', `${a.name} · ${a.categories}`], ...details],
      links: [{ label: 'Open Affiliate partners', to: adminPath('AD28', '?from=system-audit') }],
    });

  const runTest = (a: Affiliate, template: string) => {
    if (!hasSlot(template)) return setTest({ id: a.id, ok: false });
    const part = partNumber(testPart);
    if (!part) return setTest({ id: a.id, ok: false, part: '' });
    setTest({ id: a.id, ok: true, part: testPart.trim(), url: template.replace('{part}', encodeURIComponent(part)) });
  };

  const save = (a: Affiliate, template: string) => {
    if (!hasSlot(template)) return setTest({ id: a.id, ok: false });
    change(a, { template });
    log('Changed affiliate link template', a, 'Link template edit', [
      ['Before', a.template || 'None'],
      ['After', template],
    ]);
    setDrafts(({ [a.id]: _drop, ...rest }) => rest);
    setNote(`Saved the link template for ${a.name}. ${a.status === 'Active' ? `New links in ${PLACES} use it now.` : 'It is used once you resume the partner.'} The change is in the System audit log.`);
  };

  const setStatus = (a: Affiliate, status: Status) => {
    change(a, { status });
    log(status === 'Paused' ? 'Paused affiliate partner' : 'Resumed affiliate partner', a, status === 'Paused' ? 'Links removed' : 'Links back on', [
      ['Status', `${a.status} → ${status}`],
      ['Links in', PLACES],
    ]);
    setNote(
      status === 'Paused'
        ? `Paused ${a.name}. Its links are gone from ${PLACES}. The change is in the System audit log.`
        : `Resumed ${a.name}. Its links show in ${PLACES} again. The change is in the System audit log.`,
    );
  };

  const name = form.name.trim();
  const errors = {
    name: !name ? 'Enter the partner’s name' : partners.some((p) => p.name.toLowerCase() === name.toLowerCase()) ? 'That partner is already here' : undefined,
    categories: !form.categories.trim() ? 'Enter at least one category' : undefined,
  };
  const valid = !errors.name && !errors.categories;
  const closeForm = () => {
    setAdding(false);
    setForm(BLANK);
    setTried(false);
  };
  const create = () => {
    setTried(true);
    if (!valid) return;
    const a: Affiliate = { id: `n${Date.now()}`, name, categories: form.categories.trim(), discount: form.discount.trim() || '—', status: 'Paused', template: '' };
    write({ ...store, added: [...store.added, a] });
    log('Added affiliate partner', a, 'New retail partner', [
      ['Discount', a.discount],
      ['Status', 'Paused until it has a link template'],
    ]);
    setNote(`Added ${name}. It stays paused until it has a link template: add one below, then Resume. The change is in the System audit log.`);
    setOpen(a.id);
    setTest(null);
    closeForm();
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Affiliate partners')}
      title="Affiliate partners"
      subtitle="Retail partners whose links the homeowner app uses for parts · HouseCue sells no parts"
    >
      <div className="hc-support__grid3">
        <StatTile label="Active" value={active.length} meta={`Links in ${PLACES}`} />
        <StatTile label="Paused" value={paused} meta="No links shown" />
        <StatTile label="Categories with a link" value={categories.length} meta={categories.length ? categories.join(', ') : 'None'} />
      </div>

      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Partner</th>
              <th scope="col">Categories</th>
              <th scope="col">Discount</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {partners.map((a) => {
              const expanded = open === a.id;
              const draft = drafts[a.id] ?? a.template;
              const changed = draft.trim() !== a.template;
              const t = test?.id === a.id ? test : null;
              return (
                <Fragment key={a.id}>
                  <tr className={[expanded ? 'is-current' : '', a.status === 'Paused' ? 'hc-ad28-quiet' : ''].filter(Boolean).join(' ') || undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad28-open"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad28-${a.id}`}
                        onClick={() => {
                          setOpen(expanded ? null : a.id);
                          setTest(null);
                        }}
                      >
                        <span>{a.name}</span>
                        <span className="hc-small hc-muted">{a.status === 'Active' ? `Links in ${PLACES}` : 'No links shown'}</span>
                      </button>
                    </th>
                    <td>{a.categories}</td>
                    <td className="hc-admin-nowrap">{a.discount}</td>
                    <td className="hc-admin-nowrap">
                      <StatusPill label={a.status} tone={a.status === 'Active' ? 'success' : 'warning'} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad28-${a.id}`} className="hc-ad28-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad28-detail__body">
                          <h3 className="hc-large-bold">{a.name} · link template</h3>
                          <div className="hc-support__grid2">
                            <Input
                              label="Link template" required
                              value={draft}
                              helper="Put {part} where the part number goes"
                              onValueChange={(v) => {
                                setDrafts({ ...drafts, [a.id]: v });
                                setTest(null);
                              }}
                              error={t && !t.ok && !hasSlot(draft) ? 'Add {part} where the part number goes' : undefined}
                            />
                            <Input
                              label="Test part and model" required
                              value={testPart}
                              onValueChange={(v) => {
                                setTestPart(v);
                                setTest(null);
                              }}
                              error={t && !t.ok && hasSlot(draft) ? 'Enter a part number and model to test' : undefined}
                            />
                          </div>
                          {t?.ok && (
                            <Banner tone="success" title="Link works">
                              {t.url} opens {t.part} at {a.name}. Test only: nothing is bought.
                            </Banner>
                          )}
                          <div className="hc-support-actions">
                            <Button variant="secondary" onClick={() => runTest(a, draft.trim())}>
                              Test link
                            </Button>
                            <Button disabled={!changed} onClick={() => save(a, draft.trim())}>
                              Save
                            </Button>
                            {a.status === 'Active' ? (
                              <Button variant="secondary" onClick={() => setStatus(a, 'Paused')}>
                                Pause
                              </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                disabled={!hasSlot(a.template)}
                                title={hasSlot(a.template) ? undefined : 'Save a link template first'}
                                onClick={() => setStatus(a, 'Active')}
                              >
                                Resume
                              </Button>
                            )}
                          </div>
                          {a.status === 'Paused' && !hasSlot(a.template) && (
                            <p className="hc-small hc-muted">Save a link template with {'{part}'} before you resume this partner.</p>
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

      <Banner tone="info">Pausing a partner removes its links from Task detail and the DIY coach at once.</Banner>

      {adding ? (
        <div ref={formRef}>
          <Card gap={3} aria-labelledby="hc-ad28-form-title">
            <h2 id="hc-ad28-form-title" className="hc-large-bold">
              Add partner
            </h2>
            <div className="hc-support__grid3">
              <Input label="Partner name" required value={form.name} onValueChange={(v) => setForm({ ...form, name: v })} error={tried ? errors.name : undefined} />
              <Input label="Categories" required value={form.categories} onValueChange={(v) => setForm({ ...form, categories: v })} error={tried ? errors.categories : undefined} />
              <Input label="Discount" value={form.discount} onValueChange={(v) => setForm({ ...form, discount: v })} helper="Optional" />
            </div>
            <div className="hc-support-actions">
              <Button onClick={create}>Create</Button>
              <Button variant="secondary" onClick={closeForm}>
                Cancel
              </Button>
            </div>
          </Card>
        </div>
      ) : (
        <div>
          <Button
            onClick={() => {
              setAdding(true);
              requestAnimationFrame(() => formRef.current?.querySelector('input')?.focus());
            }}
          >
            Add partner
          </Button>
        </div>
      )}

      <Card gap={2}>
        <h2 className="hc-large-bold">Other partner settings</h2>
        <ul className="hc-ad28-related">
          <li>
            <Button variant="link" to={adminPath('AD34', '?from=affiliates')}>
              Partner programs
            </Button>
            <span className="hc-small hc-muted">Inspector and realtor partners · gift links</span>
          </li>
          <li>
            <Button variant="link" to={adminPath('AD35', '?from=affiliates')}>
              Data licensing
            </Button>
            <span className="hc-small hc-muted">Anonymized datasets from opted-in homes only</span>
          </li>
        </ul>
      </Card>
    </AdminPage>
  );
}
