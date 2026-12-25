import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { logAuditEntry } from './_audit-data';
import './AD18-content-and-notification-templates.css';

type Channel = 'Push' | 'SMS' | 'Email';
type Lang = 'en' | 'es';
type Copy = { subject?: string; body: string };
type Spanish = 'Up to date' | 'Out of date' | 'Flagged';

type Template = {
  id: string;
  name: string;
  channel: Channel;
  updated: string;
  en: Copy;
  es: Copy;
  spanish: Spanish;
  /** Why the Spanish is out of date (Figma: "English body changed Nov 6.") */
  since?: string;
  /** Sample values for the preview, per language */
  sample: Record<Lang, Record<string, string>>;
  /** Admin Demo's edit (helper menu) */
  demo: { en: Copy; es: Copy };
};

const SPANISH_TONE: Record<Spanish, StatusTone> = { 'Up to date': 'success', 'Out of date': 'warning', Flagged: 'danger' };

/** The Pro plan was $10/month before the two-tier pricing decision (AD17, AD16 AL-77151: $25/month) */
const RETIRED = ['$10/month', '$10/mes'];
const namesRetiredPrice = (c: Copy) => RETIRED.some((p) => `${c.subject ?? ''} ${c.body}`.includes(p));

const TEMPLATES: Template[] = [
  {
    id: 'booking-confirmed',
    name: 'Booking confirmed',
    channel: 'Push',
    updated: 'Oct 30',
    en: { body: 'You’re booked: {service} with {pro}, {date}, {window}.' },
    es: { body: 'Reserva confirmada: {service} con {pro}, {date}, {window}.' },
    spanish: 'Up to date',
    sample: {
      en: { service: 'Drain clearing', pro: 'Copperwick Pipe Co.', date: 'Thu, Nov 20', window: '8–10 AM' },
      es: { service: 'Destape de drenaje', pro: 'Copperwick Pipe Co.', date: 'jue 20 de nov', window: '8–10 a. m.' },
    },
    demo: {
      en: { body: 'You’re booked: {service} with {pro}, {date}, {window}. We’ll remind you the day before.' },
      es: { body: 'Reserva confirmada: {service} con {pro}, {date}, {window}. Te lo recordaremos un día antes.' },
    },
  },
  {
    id: 'appeal-decided',
    name: 'Appeal decided',
    channel: 'Email',
    updated: 'Nov 6',
    en: {
      subject: 'Your appeal has been decided',
      body: 'Hi {first_name}, a person on our team has reviewed your appeal for job {job_id}. Decision: {decision}. See the full reasoning in the app under Jobs. If your appeal is upheld, your $250 appeal fee is refunded.',
    },
    es: {
      subject: 'Su apelación ha sido resuelta',
      body: 'Hola {first_name}, revisamos su apelación del trabajo {job_id}. Decisión: {decision}.',
    },
    spanish: 'Out of date',
    since: 'English body changed Nov 6.',
    sample: {
      en: { first_name: 'Goldie', job_id: 'J-19004', decision: 'upheld, $650 refunded from the hold' },
      es: { first_name: 'Goldie', job_id: 'J-19004', decision: 'procedente, se reembolsan los $650 retenidos' },
    },
    demo: {
      en: {
        subject: 'Your appeal has been decided',
        body: 'Hi {first_name}, a person on our team has reviewed your appeal for job {job_id}. Decision: {decision}. See the full reasoning in the app under Jobs. If your appeal is upheld, your $250 appeal fee is refunded.',
      },
      es: {
        subject: 'Su apelación ha sido resuelta',
        body: 'Hola {first_name}, una persona de nuestro equipo revisó su apelación del trabajo {job_id}. Decisión: {decision}. Vea el razonamiento completo en la app, en Trabajos. Si su apelación procede, le reembolsamos la tarifa de apelación de $250.',
      },
    },
  },
  {
    id: 'pro-charge-failed',
    name: 'Pro charge failed',
    channel: 'SMS',
    updated: 'Nov 6',
    en: { body: 'HouseCue: we couldn’t charge your card for Pro. Update it in the app by {date} to keep Pro.' },
    es: { body: 'HouseCue: no pudimos cobrar tu tarjeta para Pro. Actualízala en la app antes del {date} para mantener Pro.' },
    spanish: 'Up to date',
    sample: { en: { date: 'Nov 25' }, es: { date: '25 de nov' } },
    demo: {
      en: { body: 'HouseCue: we couldn’t charge your card for Pro. Update it in the app by {date} to keep Pro and your 2.5% booking fee.' },
      es: { body: 'HouseCue: no pudimos cobrar tu tarjeta para Pro. Actualízala en la app antes del {date} para mantener Pro y tu tarifa de 2.5%.' },
    },
  },
  {
    id: 'vendor-plan-summary',
    name: 'Vendor plan summary',
    channel: 'Email',
    updated: 'Sep 12',
    en: {
      subject: 'Your HouseCue plan',
      body: 'Hi {first_name}, you’re on the {plan} plan. Pro is $10/month and lowers your booking fee to 2.5%. Switch plans any time in Account.',
    },
    es: {
      subject: 'Tu plan de HouseCue',
      body: 'Hola {first_name}, estás en el plan {plan}. Pro cuesta $10/mes y baja tu tarifa por reserva al 2.5%. Cambia de plan cuando quieras en Cuenta.',
    },
    spanish: 'Flagged',
    sample: { en: { first_name: 'Marco', plan: 'Free' }, es: { first_name: 'Marco', plan: 'Gratis' } },
    demo: {
      en: {
        subject: 'Your HouseCue plan',
        body: 'Hi {first_name}, you’re on the {plan} plan, with a 5% booking fee. Pro is $25/month (3-month minimum) and lowers your booking fee to 2.5%. Switch plans any time in Account.',
      },
      es: {
        subject: 'Tu plan de HouseCue',
        body: 'Hola {first_name}, estás en el plan {plan}, con una tarifa por reserva del 5%. Pro cuesta $25/mes (mínimo 3 meses) y baja tu tarifa por reserva al 2.5%. Cambia de plan cuando quieras en Cuenta.',
      },
    },
  },
];

/* ---------------- Saved edits this visit (session) ---------------- */

type Saved = Pick<Template, 'en' | 'es' | 'spanish' | 'since' | 'updated'>;
const KEY = 'hc-admin-templates';
const signal = createSignal();
const readSaved = () => loadJson<Record<string, Saved>>('session', KEY, {});
function useTemplates(): Template[] {
  signal.useChanges();
  const saved = readSaved();
  return TEMPLATES.map((t) => ({ ...t, ...saved[t.id] }));
}
function saveTemplate(id: string, s: Saved) {
  saveJson('session', KEY, { ...readSaved(), [id]: s });
  signal.emit();
}

const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
const sameCopy = (a: Copy, b: Copy) => (a.subject ?? '') === (b.subject ?? '') && a.body === b.body;
const trimCopy = (c: Copy, email: boolean): Copy => (email ? { subject: (c.subject ?? '').trim(), body: c.body.trim() } : { body: c.body.trim() });

type Form = { id: string; en: Copy; es: Copy };

/**
 * AD18 Content and notification templates — Figma web 215:6410 (J4 Admin, AW18). Push, SMS and email copy in
 * English and Spanish: edit a template with a preview, keep the Spanish in step, catch copy that names a retired
 * price. Nav: Platform, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma's two columns (the table | a 440px editor card and the
 * Retired price banner) are stacked: the editor opens under the template's row (Appeal decided is open on arrival, as
 * Figma draws it) and the Retired price banner sits above the table, with Open template. The Spanish column is a
 * pill (Up to date · Out of date · Flagged).
 * Review change: the editor adds the body (Figma: subjects only): email templates have Subject and Body in English and
 * Spanish; push and SMS have Message (English) and Message (Spanish). Fields hold the template's current copy.
 * Review change (actions, Figma draws the buttons only): Save needs a change; Figma shows no reason or confirm, so
 * Save saves at once, with a success banner, Updated "Nov 18", and a System audit log entry (no filter chip fits;
 * logged with the change as its reason). The Spanish status follows the copy: saving new Spanish makes it Up to date,
 * changing only the English makes it Out of date ("English changed Nov 18."), and copy naming the retired $10/month
 * price stays Flagged (the banner goes once both languages are fixed). Admin Demo on the helper menu fills an edit
 * for the open template (Appeal decided: the missing Spanish; Vendor plan summary: the $25/month price).
 * Review change: Preview opens a preview under the fields with English | Español chips, the variables filled with
 * sample values (Goldie Wilson's appeal on J-19004 for Appeal decided), an email's subject, and the SMS length.
 * Review change: Figma's breadcrumb parent ("Service catalog and maintenance templates") follows ?from= like every
 * admin page; AD13's Maintenance templates tab links here with ?from=catalog.
 */
export default function ContentAndNotificationTemplates(_: ScreenProps) {
  const crumb = useAdminCrumb('Content and notification templates');
  const templates = useTemplates();
  const byId = (id: string) => templates.find((t) => t.id === id)!;
  const formFor = (t: Template): Form => ({ id: t.id, en: { ...t.en }, es: { ...t.es } });

  const [form, setForm] = useState<Form | null>(() => formFor(byId('appeal-decided')));
  const [preview, setPreview] = useState<Lang | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const flagged = templates.filter((t) => namesRetiredPrice(t.en) || namesRetiredPrice(t.es));

  useDemoActions(
    form
      ? [
          {
            label: 'Admin Demo',
            onClick: () => {
              const t = byId(form.id);
              setForm({ id: t.id, en: { ...t.demo.en }, es: { ...t.demo.es } });
            },
          },
        ]
      : [],
  );

  const open = (t: Template) => {
    setForm(form?.id === t.id ? null : formFor(t));
    setPreview(null);
  };

  const save = (f: Form) => {
    const t = byId(f.id);
    const email = t.channel === 'Email';
    const en = trimCopy(f.en, email);
    const es = trimCopy(f.es, email);
    const enChanged = !sameCopy(en, t.en);
    const esChanged = !sameCopy(es, t.es);
    const retired = namesRetiredPrice(en) || namesRetiredPrice(es);
    const spanish: Spanish = retired ? 'Flagged' : esChanged ? 'Up to date' : enChanged ? 'Out of date' : t.spanish === 'Flagged' ? 'Up to date' : t.spanish;
    const since = spanish === 'Out of date' ? (esChanged ? t.since : 'English changed Nov 18.') : undefined;
    saveTemplate(t.id, { en, es, spanish, since, updated: 'Nov 18' });

    const what = [enChanged ? 'English' : '', esChanged ? 'Spanish' : ''].filter(Boolean).join(' and ');
    const reason =
      t.spanish !== 'Up to date' && spanish === 'Up to date'
        ? t.spanish === 'Flagged'
          ? 'Removed the retired $10/month price'
          : 'Brought the Spanish up to date'
        : `Edited the ${what} copy`;
    logAuditEntry({
      action: 'Edited template',
      object: `${t.name} · ${t.channel}`,
      reason,
      kinds: [],
      details: [
        ['Changed', `${what} copy`],
        ['Spanish', spanish],
        ...(enChanged ? [['English now', `${en.subject ? `${en.subject} · ` : ''}${en.body}`] as [string, string]] : []),
        ...(esChanged ? [['Spanish now', `${es.subject ? `${es.subject} · ` : ''}${es.body}`] as [string, string]] : []),
      ],
      links: [{ label: 'Open Content and notification templates', to: adminPath('AD18', '?from=system-audit') }],
    });
    setForm(null);
    setPreview(null);
    setNote(
      `Saved ${t.name} · ${t.channel} (${what} copy). Spanish: ${spanish}.${spanish === 'Out of date' ? ' Update the Spanish to match.' : ''} Logged to the System audit log.`,
    );
  };

  const field = (f: Form, lang: Lang, key: 'subject' | 'body', label: string, multiline: boolean) => (
    <Input
      label={label} required
      type={multiline ? 'multiline' : 'text'}
      rows={multiline ? 5 : undefined}
      value={f[lang][key] ?? ''}
      onValueChange={(v) => setForm({ ...f, [lang]: { ...f[lang], [key]: v } })}
    />
  );

  const previewBox = (t: Template, f: Form, lang: Lang) => {
    const copy = f[lang];
    const values = t.sample[lang];
    const body = fill(copy.body, values);
    return (
      <div className="hc-ad18-preview" aria-label={`Preview, ${lang === 'en' ? 'English' : 'Spanish'}`}>
        <ChipGroup aria-label="Preview language">
          <Chip size="small" selected={lang === 'en'} onClick={() => setPreview('en')}>
            English
          </Chip>
          <Chip size="small" selected={lang === 'es'} onClick={() => setPreview('es')}>
            Español
          </Chip>
        </ChipGroup>
        {t.channel === 'Email' && (
          <div className="hc-ad18-preview__frame">
            <p className="hc-small hc-muted">From HouseCue · to {values.first_name ?? 'the member'}</p>
            <p className="hc-medium-semibold">{fill(copy.subject ?? '', values)}</p>
            <p className="hc-medium">{body}</p>
          </div>
        )}
        {t.channel === 'Push' && (
          <div className="hc-ad18-preview__frame">
            <p className="hc-small hc-muted">HouseCue · now</p>
            <p className="hc-medium">{body}</p>
          </div>
        )}
        {t.channel === 'SMS' && (
          <div className="hc-ad18-preview__frame">
            <p className="hc-medium hc-ad18-bubble">{body}</p>
            <p className="hc-small hc-muted">
              {body.length} characters · {body.length <= 160 ? '1 text' : `${Math.ceil(body.length / 153)} texts`}
            </p>
          </div>
        )}
        <p className="hc-small hc-muted">Sample values in place of the {'{variables}'}.</p>
      </div>
    );
  };

  const editor = (t: Template, f: Form) => {
    const email = t.channel === 'Email';
    const changed = !sameCopy(trimCopy(f.en, email), t.en) || !sameCopy(trimCopy(f.es, email), t.es);
    const missing = !f.en.body.trim() || !f.es.body.trim() || (email && (!(f.en.subject ?? '').trim() || !(f.es.subject ?? '').trim()));
    return (
      <div className="hc-ad18-editor">
        <h2 className="hc-large-bold">
          {t.name} · {t.channel}
        </h2>
        {email ? (
          <>
            <div className="hc-support__grid2">
              {field(f, 'en', 'subject', 'Subject (English)', false)}
              {field(f, 'es', 'subject', 'Subject (Spanish)', false)}
            </div>
            <div className="hc-support__grid2">
              {field(f, 'en', 'body', 'Body (English)', true)}
              {field(f, 'es', 'body', 'Body (Spanish)', true)}
            </div>
          </>
        ) : (
          <div className="hc-support__grid2">
            {field(f, 'en', 'body', 'Message (English)', true)}
            {field(f, 'es', 'body', 'Message (Spanish)', true)}
          </div>
        )}
        {t.spanish === 'Out of date' && (
          <Banner tone="warning" title="Spanish out of date">
            {t.since ?? 'English changed.'}
          </Banner>
        )}
        {(namesRetiredPrice(f.en) || namesRetiredPrice(f.es)) && (
          <Banner tone="error" title="Retired price">
            “{t.name}” still names the $10/month price.
          </Banner>
        )}
        {preview && previewBox(t, f, preview)}
        <div className="hc-ad18-editor__actions">
          {!changed && <p className="hc-small hc-muted">Edit the copy to save.</p>}
          <div className="hc-support-actions">
            <Button disabled={!changed || missing} onClick={() => save(f)}>
              Save
            </Button>
            <Button variant="secondary" aria-expanded={!!preview} onClick={() => setPreview(preview ? null : 'en')}>
              {preview ? 'Hide preview' : 'Preview'}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <AdminPage active="platform" breadcrumb={crumb} title="Content and notification templates" subtitle="Push, SMS and email copy in English and Spanish">
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=templates')}>View in the System audit log</Link>
        </Banner>
      )}

      {flagged.filter((t) => form?.id !== t.id).map((t) => (
        <Banner key={t.id} tone="error" title="Retired price">
          <span className="hc-ad18-flag">
            <span>“{t.name}” still names the $10/month price.</span>
            <Button
              size="small"
              variant="secondary"
              onClick={() => {
                setForm(formFor(t));
                setPreview(null);
                setNote(null);
              }}
            >
              Open template
            </Button>
          </span>
        </Banner>
      ))}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad18-table">
          <thead>
            <tr>
              <th scope="col">Template</th>
              <th scope="col">Channel</th>
              <th scope="col">Spanish</th>
              <th scope="col">Updated</th>
            </tr>
          </thead>
          <tbody>
            {templates.map((t) => {
              const expanded = form?.id === t.id;
              return (
                <Fragment key={t.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-ad18-title"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad18-${t.id}`}
                        onClick={() => open(t)}
                      >
                        {t.name}
                      </button>
                    </th>
                    <td className="hc-admin-nowrap">{t.channel}</td>
                    <td className="hc-admin-nowrap">
                      <StatusPill label={t.spanish} tone={SPANISH_TONE[t.spanish]} />
                    </td>
                    <td className="hc-admin-nowrap">{t.updated}</td>
                  </tr>
                  {expanded && form && (
                    <tr id={`hc-ad18-${t.id}`} className="is-current hc-ad18-detail">
                      <td colSpan={4}>{editor(t, form)}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}
