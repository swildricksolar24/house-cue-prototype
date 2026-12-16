import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { FLAGS, METROS, flagById, flagOn, metroName, setFlag, useConfigState, type FlagId, type Metro } from './_config-data';
import './AD22-feature-flags-and-app-config.css';

/** The flag and metro being changed */
type Editing = { flag: FlagId; metro: Metro; on: boolean; reason: string; counsel: boolean };

/** Figma's wording for a flag that is off in a metro for a known reason */
const OFF_BECAUSE: Partial<Record<string, string>> = {
  'permit-tracking:tucson': 'Off until Tucson booking opens',
  'rebate-finder:dallas': 'Off until Dallas utility data is loaded',
  'service-plans:dallas': 'Off until Dallas booking opens',
  'customer-score:phoenix': 'Off at launch (#165)',
  'customer-score:tucson': 'Off at launch (#165)',
  'customer-score:dallas': 'Off at launch (#165)',
};

/** Rebate finder needs utility data for the metro first (Figma's warning banner); Dallas has none yet */
const blocked = (flag: FlagId, metro: Metro) => flag === 'rebate-finder' && metro === 'dallas';

const DEMO_REASON: Record<FlagId, string> = {
  'service-plans': 'Service plan pricing is approved for this metro and pros are signed up.',
  'rebate-finder': 'Utility rebate data for this metro passed QA on Nov 17.',
  'permit-tracking': 'Tucson booking opens this week; permit data from Pima County is connected.',
  'neighborhood-deals': 'Wave 3 pilot: a small test with members who opted in to early features.',
  'customer-score': 'Counsel cleared Compliance Register item 15 on Nov 17 (memo CR-15); turning on as planned.',
};

/**
 * AD22 Feature flags and app config — Figma web 215:6077 (J4 Admin, AW21) with the branch 233:14314 "Customer-score
 * flag toggle" (?state=customer-score; caption 233:14550: customer_score_visible is off at launch and vendors see
 * nothing until it is on). Nav: Platform, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma's two columns (the flag table | a 440px side card for
 * Permit tracking · Tucson and the "Depends on rebate data" banner) are stacked: the side card opens as a row under
 * the feature it changes, and the banner sits under the table.
 * Review change: every metro cell is a button showing On or Off; it opens the editor for that feature and metro (Figma
 * draws plain text and one fixed card). The page opens on Permit tracking · Tucson, as Figma draws it.
 * Review change: a fifth row, "Customer score visible to vendors · customer_score_visible" (Off in every metro), is
 * the flag from the branch frame, which Figma names only in the caption; ?state=customer-score (and the link from
 * AD38 Customer score parameters, ?from=score-params) opens its editor on Phoenix. The editor links back to AD38
 * (?from=flags).
 * Review change (actions): Figma's switch starts On while the card says "Off until Tucson booking opens"; here the
 * switch starts at the current value and Save needs a change and a reason (blank; Admin Demo on the helper menu fills
 * one). Turning the customer score on also needs "Counsel has cleared Compliance Register item 15" ticked (from AD38's
 * copy). Rebate finder can't be turned on in Dallas: the switch is disabled with Figma's banner. Saving changes the
 * table cell, shows a success banner with a link to the System audit log (AD16, ?from=flags), and lists the change
 * with its reason in Recent changes (new card).
 * Review change: Figma's breadcrumb parent is "Metro and coverage manager" (AD12); the breadcrumb follows ?from= like
 * every admin page (Metro and coverage manager from AD12 with ?from=metros, Admin when opened directly; Customer score parameters from AD38, as
 * the branch frame draws it).
 * Review change: "Change is logged to the system audit log" drops Figma's screen code "(AD16)".
 * Review change: the subtitle ends "booking itself is switched in Metros and coverage" (Figma: "on AD12", a screen code).
 */
export default function FeatureFlagsAndAppConfig(_: ScreenProps) {
  const [params] = useSearchParams();
  const branch = params.get('state') === 'customer-score';
  const state = useConfigState();

  const open = (flag: FlagId, metro: Metro): Editing => ({ flag, metro, on: flagOn(state, flag, metro), reason: '', counsel: false });
  const [editing, setEditing] = useState<Editing | null>(() => (branch ? open('customer-score', 'phoenix') : open('permit-tracking', 'tucson')));
  const [note, setNote] = useState<string | null>(null);

  // Choosing the branch state from the prototype bar opens the customer-score flag (and leaving it, Figma's default)
  useEffect(() => {
    setEditing(branch ? open('customer-score', 'phoenix') : open('permit-tracking', 'tucson'));
    setNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch]);

  useDemoActions(
    editing
      ? [
          {
            label: 'Admin Demo',
            onClick: () => {
              const now = flagOn(state, editing.flag, editing.metro);
              setEditing({
                ...editing,
                on: editing.on === now && !blocked(editing.flag, editing.metro) ? !now : editing.on,
                reason: DEMO_REASON[editing.flag],
                counsel: editing.flag === 'customer-score' ? true : editing.counsel,
              });
            },
          },
        ]
      : [],
  );

  const save = (e: Editing) => {
    const f = flagById(e.flag);
    setFlag(e.flag, e.metro, e.on, e.reason.trim(), 'Nov 18');
    const name = f.key ?? f.name;
    const what =
      e.flag === 'customer-score'
        ? e.on
          ? `Vendors in ${metroName(e.metro)} now see one overall rating for the homeowner on new requests.`
          : `Vendors in ${metroName(e.metro)} no longer see the customer score.`
        : e.on
          ? `${f.where} in ${metroName(e.metro)} from now on.`
          : `It’s hidden in ${metroName(e.metro)} from now on.`;
    setNote(`${name} is ${e.on ? 'On' : 'Off'} in ${metroName(e.metro)}. ${what} Logged to the system audit log with your reason.`);
    setEditing(null);
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Feature flags and app config')}
      title="Feature flags and app config"
      subtitle="Turn features on or off per metro · booking itself is switched in Metros and coverage"
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=flags')}>View in the System audit log</Link>
        </Banner>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad22-table">
          <thead>
            <tr>
              <th scope="col">Feature</th>
              {METROS.map((m) => (
                <th key={m.id} scope="col">
                  {m.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FLAGS.map((f) => {
              const rowOpen = editing?.flag === f.id;
              return (
                <Fragment key={f.id}>
                  <tr className={rowOpen ? 'is-current' : undefined}>
                    <th scope="row">
                      <span className="hc-admin-cell">
                        <span>{f.name}</span>
                        {f.key && <span className="hc-small hc-muted">{f.key}</span>}
                      </span>
                    </th>
                    {METROS.map((m) => {
                      const on = flagOn(state, f.id, m.id);
                      const selected = rowOpen && editing?.metro === m.id;
                      return (
                        <td key={m.id} className="hc-ad22-metro">
                          <button
                            type="button"
                            className="hc-ad22-cell hc-focus-ring"
                            aria-pressed={selected}
                            aria-label={`${f.name}, ${m.name}: ${on ? 'On' : 'Off'}. Change`}
                            onClick={() => {
                              setNote(null);
                              setEditing(selected ? null : open(f.id, m.id));
                            }}
                          >
                            <StatusPill label={on ? 'On' : 'Off'} tone={on ? 'success' : 'neutral'} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                  {rowOpen && editing && (
                    <tr className="is-current hc-ad22-editrow">
                      <td colSpan={METROS.length + 1}>
                        <FlagEditor editing={editing} now={flagOn(state, editing.flag, editing.metro)} onChange={setEditing} onCancel={() => setEditing(null)} onSave={() => save(editing)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <Banner tone="warning" title="Depends on rebate data">
        Rebate finder needs utility data for the metro first.
      </Banner>

      {state.flagChanges.length > 0 && (
        <Card gap={2}>
          <h2 className="hc-large-bold">Recent changes</h2>
          <ul className="hc-ad22-changes">
            {[...state.flagChanges].reverse().map((c, i) => {
              const f = flagById(c.flag);
              return (
                <li key={i} className="hc-ad22-change">
                  <div className="hc-ad22-change__head">
                    <p className="hc-medium-semibold">
                      {f.name} · {metroName(c.metro)}
                    </p>
                    <StatusPill label={c.on ? 'Turned on' : 'Turned off'} tone={c.on ? 'success' : 'neutral'} />
                  </div>
                  <p className="hc-small hc-muted">
                    {c.when} · Admin · Reason: {c.reason}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="hc-small hc-muted">
            Every change is logged to the <Link to={adminPath('AD16', '?from=flags')}>system audit log (AD16)</Link>.
          </p>
        </Card>
      )}
    </AdminPage>
  );
}

function FlagEditor({
  editing,
  now,
  onChange,
  onCancel,
  onSave,
}: {
  editing: Editing;
  now: boolean;
  onChange: (e: Editing) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const f = flagById(editing.flag);
  const metro = metroName(editing.metro);
  const score = editing.flag === 'customer-score';
  const isBlocked = blocked(editing.flag, editing.metro) && !now;
  const changed = editing.on !== now;
  const needsCounsel = score && editing.on && !now;
  const ready = changed && !!editing.reason.trim() && (!needsCounsel || editing.counsel);
  const title = editing.on ? `On in ${metro}` : (OFF_BECAUSE[`${editing.flag}:${editing.metro}`] ?? `Off in ${metro}`);

  return (
    <div className="hc-ad22-editor">
      <h2 className="hc-large-bold">
        {f.name} · {metro}
      </h2>
      <div className="hc-ad22-toggle">
        <span className="hc-ad22-toggle__text">
          <span id="hc-ad22-toggle-title" className="hc-medium-semibold">
            {title}
          </span>
          <span className="hc-small hc-muted">
            {score ? 'Score is computed but vendors don’t see it until this is on. ' : ''}
            {f.where}
          </span>
        </span>
        <Switch
          aria-labelledby="hc-ad22-toggle-title"
          checked={editing.on}
          disabled={isBlocked}
          onCheckedChange={(on) => onChange({ ...editing, on, counsel: on ? editing.counsel : false })}
        />
      </div>
      {isBlocked && (
        <Banner tone="warning" title="Depends on rebate data">
          Rebate finder needs utility data for the metro first. Dallas has none yet, so it stays off.
        </Banner>
      )}
      {score && (
        <p className="hc-small hc-muted">
          Formula, inputs and history: <Link to={adminPath('AD38', '?from=flags')}>Customer score parameters</Link>
        </p>
      )}
      {needsCounsel && (
        <Checkbox
          label="Counsel has cleared Compliance Register item 15"
          checked={editing.counsel}
          onChange={(e) => onChange({ ...editing, counsel: e.target.checked })}
        />
      )}
      {!isBlocked && (
        <Input
          label="Reason (required)"
          type="multiline"
          placeholder={score ? 'e.g. Counsel cleared item 15 on …' : 'Why this changes'}
          value={editing.reason}
          onValueChange={(reason) => onChange({ ...editing, reason })}
        />
      )}
      <p className="hc-small hc-muted">Change is logged to the system audit log.</p>
      <div className="hc-ad22-editor__actions">
        {!isBlocked && !changed && <p className="hc-small hc-muted">Turn the switch to change it.</p>}
        <div className="hc-support-actions">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!ready} onClick={onSave}>
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
