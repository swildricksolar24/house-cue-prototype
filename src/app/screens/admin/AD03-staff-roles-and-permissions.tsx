import { Fragment, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  LIMITS,
  MATRIX_ROLES,
  PERMISSIONS,
  ROLES,
  STAFF_STATUS,
  addStaff,
  changePermission,
  changeRole,
  langsText,
  metrosText,
  permissionValue,
  queuesText,
  resetTwoFactor,
  roleById,
  useStaff,
  useStaffState,
  type PermissionId,
  type RoleId,
  type Staff,
} from './_staff-data';
import './AD03-staff-roles-and-permissions.css';

type StaffEdit = { id: string; role: RoleId; limit: string; reason: string };
type PermEdit = { id: PermissionId; values: Record<string, string>; reason: string };
type NewStaff = { name: string; email: string; role: RoleId | ''; limit: string };
const BLANK: NewStaff = { name: '', email: '', role: '', limit: '' };
type Note = { text: string; where: 'top' | 'matrix' | 'add'; assign?: string };

/** Admin Demo on a matrix row: a sample change (or back, if it's already made) and its reason */
const DEMO_PERM: Record<PermissionId, { role: RoleId; value: string; back: string; reason: string }> = {
  refunds: { role: 'agent', value: 'Request only', back: '—', reason: 'Agents already request refunds in the refund tool; the matrix should say so.' },
  'view-as': { role: 'agent', value: 'Yes', back: '—', reason: 'Agents handle most sign-in tickets and need read-only access to confirm what the user sees.' },
  propose: { role: 'senior', value: 'Yes', back: '—', reason: 'Seniors handle escalations and see repeat abuse first; an admin still confirms.' },
  confirm: { role: 'trust', value: 'Yes', back: '—', reason: 'Trust and safety confirms suspensions overnight when no admin is on call.' },
  appeal: { role: 'trust', value: 'Recommends', back: '—', reason: 'Trust and safety recommends on appeals that involve fraud.' },
};

const assignPath =(id: string) => adminPath('AD31', `?staff=${id}&from=roles`);
const auditLink = <Link to={adminPath('AD16', '?from=roles')}>View in the System audit log</Link>;

/**
 * AD03 Staff roles and permissions — Figma web 215:4760 (J4 Admin, AW2). Nav: Platform, as Figma highlights. Staff,
 * their role and refund limit, queues and languages; the permissions matrix; Add staff. Opened from Operations
 * overview (?from=overview); ?staff=<id> opens that person (the System audit log's links).
 * Review change (redesign for the ~726px content column): Figma's two columns (staff table + permissions matrix | a
 * 380px Add staff card) are stacked in reading order: staff table, permissions matrix, Add staff. The header's Add
 * staff button scrolls to the card and puts the cursor in Name.
 * Review change: Figma's "Staff 1–5" are named people from the rest of the console (Ray Molina, Jin Chen, Omar Haddad,
 * Priya Shah, Priya N.), in Figma's order with the same roles, limits, queues and languages; then Dana Ortiz (you),
 * L. Nguyen (the second super-admin), Marco Alvarez, Ana Ruiz, Kate Ruiz and Kim Lee (deactivated), so the list is
 * the console's real staff.
 * Review change: Queues and Languages are one column "Queues · Languages" (languages and metros on a muted line); the staff cell
 * has a muted line with the work email (or why someone is deactivated, or a two-factor reset), and Invited or
 * Deactivated shows as a pill under the role, so the table fits without scrolling.
 * Review change (actions, Figma draws none): a staff name opens an editor under the row: Role and Refund limit
 * (picking a role sets its usual limit), a required reason, Save changes; Reset two-factor (also needs the reason;
 * Figma puts it on the Add staff card, where there's nobody to reset yet); and "Queues, metros and languages" to
 * Queue, metro and language assignment (?staff=&from=roles). You can't change your own role or reset your own
 * two-factor; a deactivated person points to User management. A matrix action opens a row of five selects (one per
 * role), a reason and Save. Every save updates the table, shows a success banner and is logged to the System audit
 * log (filter Roles).
 * Review change: Add staff starts blank (Admin Demo on the helper menu fills it). Role is a select with a visible
 * label (Figma: "Role: senior agent" in the field); the refund limit follows the role and can be changed. Create and
 * invite needs a name, a work email and a role; the person is added to the table as Invited, and the banner links to
 * their assignment. Figma's "(AD31)" in the hint becomes the page name, as a link.
 */
export default function StaffRolesAndPermissions(_: ScreenProps) {
  const [params] = useSearchParams();
  const staff = useStaff();
  const state = useStaffState();

  const editFor = (p: Staff): StaffEdit => ({ id: p.id, role: p.role, limit: p.limit, reason: '' });
  const [edit, setEdit] = useState<StaffEdit | null>(() => {
    const p = staff.find((x) => x.id === params.get('staff'));
    return p ? editFor(p) : null;
  });
  const [perm, setPerm] = useState<PermEdit | null>(null);
  const [form, setForm] = useState<NewStaff>(BLANK);
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const addRef = useRef<HTMLDivElement>(null);

  const editing = edit ? staff.find((p) => p.id === edit.id) : undefined;
  const permValues = (id: PermissionId) => Object.fromEntries(MATRIX_ROLES.map((r) => [r, permissionValue(state, id, r)]));

  useDemoActions([
    {
      label: 'Admin Demo',
      onClick: () => {
        if (edit && editing && !editing.you && editing.status !== 'deactivated') {
          const promote = editing.role === 'agent' && edit.role === 'agent';
          setEdit({
            ...edit,
            role: promote ? 'senior' : edit.role,
            limit: promote ? '$250' : edit.limit,
            reason: promote
              ? 'Promoted to senior agent after three months at 96% SLA; takes refund approvals up to $250.'
              : 'Role review Nov 18: matches the work this person does today.',
          });
        } else if (perm) {
          const unchanged = MATRIX_ROLES.every((r) => perm.values[r] === permissionValue(state, perm.id, r));
          const demo = DEMO_PERM[perm.id];
          const value = perm.values[demo.role] === demo.value ? demo.back : demo.value;
          setPerm({ ...perm, values: unchanged ? { ...perm.values, [demo.role]: value } : perm.values, reason: demo.reason });
        } else {
          setForm({ name: 'Elena Vargas', email: 'elena.vargas@housecue.example', role: 'agent', limit: 'Request only' });
          addRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      },
    },
  ]);

  const openStaff = (p: Staff) => {
    setNote(null);
    setPerm(null);
    setEdit(edit?.id === p.id ? null : editFor(p));
  };

  const saveStaff = (p: Staff, e: StaffEdit) => {
    changeRole(p, e.role, e.limit, e.reason.trim());
    const what = e.role !== p.role ? `${p.name} is now ${roleById(e.role).label}` : `${p.name}’s refund limit is now ${e.limit}`;
    setNote({ text: `${what}. Logged with your reason.`, where: 'top' });
    setEdit(null);
  };

  const reset2fa = (p: Staff, e: StaffEdit) => {
    resetTwoFactor(p, e.reason.trim());
    setNote({ text: `Two-factor reset for ${p.name}: they enrol a new authenticator at their next sign-in. Logged with your reason.`, where: 'top' });
    setEdit(null);
  };

  const savePerm = (e: PermEdit) => {
    const p = PERMISSIONS.find((x) => x.id === e.id)!;
    changePermission(e.id, permValues(e.id), e.values, e.reason.trim());
    setNote({ text: `${p.label} updated. Logged with your reason.`, where: 'matrix' });
    setPerm(null);
  };

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const formReady = !!form.name.trim() && emailOk && !!form.role;
  const create = () => {
    setTried(true);
    if (!formReady || !form.role) return;
    const p = addStaff({ name: form.name.trim(), email: form.email.trim(), role: form.role, limit: form.limit || roleById(form.role).limit });
    setNote({ text: `${p.name} is added as ${roleById(p.role).label}; the invite went to ${p.email}.`, where: 'add', assign: p.id });
    setForm(BLANK);
    setTried(false);
  };

  const banner = (where: Note['where']) =>
    note?.where === where && (
      <Banner tone="success" onClose={() => setNote(null)}>
        {note.text}{' '}
        {note.assign ? (
          <>
            <Link to={assignPath(note.assign)}>Set their queues, metros and languages</Link> · {auditLink}
          </>
        ) : (
          auditLink
        )}
      </Banner>
    );

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Staff roles and permissions')}
      title="Staff roles and permissions"
      subtitle="Any admin creates staff and resets two-factor · only a super-admin grants super-admin or changes refund limits"
      actions={
        <Button
          onClick={() => {
            addRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            addRef.current?.querySelector('input')?.focus({ preventScroll: true });
          }}
        >
          Add staff
        </Button>
      }
    >
      {banner('top')}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad03-table">
          <thead>
            <tr>
              <th scope="col">Staff</th>
              <th scope="col">Role</th>
              <th scope="col">Refund limit</th>
              <th scope="col">Queues · Languages</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((p) => {
              const open = edit?.id === p.id;
              const status = STAFF_STATUS[p.status];
              return (
                <Fragment key={p.id}>
                  <tr className={open ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={open}
                        aria-controls={`hc-ad03-${p.id}`}
                        onClick={() => openStaff(p)}
                      >
                        <span>
                          {p.name}
                          {p.you && ' (you)'}
                        </span>
                        <span className="hc-small hc-muted">
                          {p.note ?? (p.twoFactor.startsWith('Reset') ? `Two-factor ${p.twoFactor.toLowerCase()}` : p.email)}
                        </span>
                      </button>
                    </th>
                    <td>
                      <span className="hc-admin-cell">
                        <span>{roleById(p.role).label}</span>
                        {p.status !== 'active' && <StatusPill className="hc-ad03-pill" label={status.label} tone={status.tone} />}
                      </span>
                    </td>
                    <td>{p.limit}</td>
                    <td>
                      <span className="hc-admin-cell">
                        <span>{queuesText(p)}</span>
                        <span className="hc-small hc-muted">
                          {langsText(p)} · {metrosText(p)}
                        </span>
                      </span>
                    </td>
                  </tr>
                  {open && edit && (
                    <tr className="is-current hc-ad03-editrow" id={`hc-ad03-${p.id}`}>
                      <td colSpan={4}>
                        <StaffEditor
                          person={p}
                          edit={edit}
                          onChange={setEdit}
                          onCancel={() => setEdit(null)}
                          onSave={() => saveStaff(p, edit)}
                          onReset={() => reset2fa(p, edit)}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <Card gap={3}>
        <h2 className="hc-large-bold">Permissions matrix (summary)</h2>
        {banner('matrix')}
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-ad03-matrix">
            <thead>
              <tr>
                <th scope="col">Action</th>
                {MATRIX_ROLES.map((r) => (
                  <th key={r} scope="col">
                    {roleById(r).short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((p) => {
                const open = perm?.id === p.id;
                return (
                  <Fragment key={p.id}>
                    <tr className={open ? 'is-current' : undefined}>
                      <th scope="row">
                        <button
                          type="button"
                          className="hc-support-table__link hc-support-table__select"
                          aria-expanded={open}
                          aria-controls={`hc-ad03-perm-${p.id}`}
                          onClick={() => {
                            setNote(null);
                            setEdit(null);
                            setPerm(open ? null : { id: p.id, values: permValues(p.id), reason: '' });
                          }}
                        >
                          {p.label}
                        </button>
                      </th>
                      {MATRIX_ROLES.map((r) => (
                        <td key={r}>{permissionValue(state, p.id, r)}</td>
                      ))}
                    </tr>
                    {open && perm && (
                      <tr className="is-current hc-ad03-editrow" id={`hc-ad03-perm-${p.id}`}>
                        <td colSpan={MATRIX_ROLES.length + 1}>
                          <PermEditor
                            edit={perm}
                            now={permValues(p.id)}
                            onChange={setPerm}
                            onCancel={() => setPerm(null)}
                            onSave={() => savePerm(perm)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="hc-small hc-muted">A super-admin can do everything. Choose an action to change who can do it.</p>
      </Card>

      <div ref={addRef}>
        <Card gap={3}>
          <h2 className="hc-large-bold">Add staff</h2>
          {banner('add')}
          <div className="hc-support__grid2">
            <Input
              label="Name" required
              placeholder="Full name"
              value={form.name}
              onValueChange={(name) => setForm({ ...form, name })}
              error={tried && !form.name.trim() ? 'Enter their name' : undefined}
            />
            <Input
              label="Work email" required
              type="email"
              placeholder="name@housecue.example"
              value={form.email}
              onValueChange={(email) => setForm({ ...form, email })}
              error={tried && !emailOk ? 'Enter a work email like name@housecue.example' : undefined}
            />
            <Select
              label="Role" required
              placeholder="Choose a role"
              options={ROLES.map((r) => ({ value: r.id, label: r.label }))}
              value={form.role}
              onValueChange={(v) => setForm({ ...form, role: v as RoleId, limit: roleById(v as RoleId).limit })}
              error={tried && !form.role ? 'Choose a role' : undefined}
            />
            <Select
              label="Refund approval limit"
              placeholder="Follows the role"
              options={LIMITS.map((l) => ({ value: l, label: l }))}
              value={form.limit}
              onValueChange={(limit) => setForm({ ...form, limit })}
              helper="Set by super-admin"
              disabled={!form.role}
            />
          </div>
          <p className="hc-small hc-muted">
            Queues, metros and languages are set on the assignment panel (
            <Link className="hc-ad03-link" to={adminPath('AD31', '?from=roles')}>
              Queue, metro and language assignment
            </Link>
            ).
          </p>
          <div className="hc-support-actions">
            <Button onClick={create}>Create and invite</Button>
          </div>
        </Card>
      </div>
    </AdminPage>
  );
}

function StaffEditor({
  person,
  edit,
  onChange,
  onCancel,
  onSave,
  onReset,
}: {
  person: Staff;
  edit: StaffEdit;
  onChange: (e: StaffEdit) => void;
  onCancel: () => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const assignment = (
    <Button variant="secondary" to={assignPath(person.id)}>
      Queues, metros and languages
    </Button>
  );
  if (person.status === 'deactivated')
    return (
      <div className="hc-ad03-editor">
        <p className="hc-medium">
          {person.name} was deactivated{person.note ? ` (${person.note.charAt(0).toLowerCase()}${person.note.slice(1)})` : ''}. Reactivate the account in{' '}
          <Link className="hc-ad03-link" to={adminPath('AD02', '?from=roles')}>
            User management
          </Link>{' '}
          first.
        </p>
        <div className="hc-support-actions hc-ad03-editor__actions">
          <Button variant="secondary" onClick={onCancel}>
            Close
          </Button>
        </div>
      </div>
    );
  if (person.you)
    return (
      <div className="hc-ad03-editor">
        <p className="hc-medium">This is you. Another super-admin changes your role or resets your two-factor.</p>
        <div className="hc-support-actions hc-ad03-editor__actions">
          {assignment}
          <Button variant="secondary" onClick={onCancel}>
            Close
          </Button>
        </div>
      </div>
    );

  const changed = edit.role !== person.role || edit.limit !== person.limit;
  const reason = !!edit.reason.trim();
  return (
    <div className="hc-ad03-editor">
      <h3 className="hc-large-bold">Change role · {person.name}</h3>
      <div className="hc-support__grid2">
        <Select
          label="Role" required
          options={ROLES.map((r) => ({ value: r.id, label: r.label }))}
          value={edit.role}
          onValueChange={(v) => onChange({ ...edit, role: v as RoleId, limit: roleById(v as RoleId).limit })}
        />
        <Select
          label="Refund limit"
          options={LIMITS.map((l) => ({ value: l, label: l }))}
          value={edit.limit}
          onValueChange={(limit) => onChange({ ...edit, limit })}
          helper={edit.limit !== person.limit ? `Now ${person.limit}` : 'Only a super-admin changes refund limits'}
        />
      </div>
      {edit.role === 'super' && person.role !== 'super' && (
        <Banner tone="warning">Super-admins can grant super-admin, change refund limits and use the kill switch.</Banner>
      )}
      <Input
        label="Reason" required
        type="multiline"
        placeholder="Why this changes"
        value={edit.reason}
        onValueChange={(r) => onChange({ ...edit, reason: r })}
      />
      <p className="hc-small hc-muted">Saving or resetting two-factor is logged to the System audit log with your reason.</p>
      <div className="hc-ad03-editor__bar">
        <div className="hc-support-actions">
          {assignment}
          <Button variant="secondary" disabled={!reason} onClick={onReset}>
            Reset two-factor
          </Button>
        </div>
        <div className="hc-support-actions">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!changed || !reason} onClick={onSave}>
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}

function PermEditor({
  edit,
  now,
  onChange,
  onCancel,
  onSave,
}: {
  edit: PermEdit;
  now: Record<string, string>;
  onChange: (e: PermEdit) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const p = PERMISSIONS.find((x) => x.id === edit.id)!;
  const changed = MATRIX_ROLES.some((r) => edit.values[r] !== now[r]);
  return (
    <div className="hc-ad03-editor">
      <h3 className="hc-large-bold">{p.label}</h3>
      <div className="hc-ad03-perm-grid">
        {MATRIX_ROLES.map((r) => (
          <Select
            key={r}
            label={roleById(r).short}
            options={p.options.map((o) => ({ value: o, label: o }))}
            value={edit.values[r]}
            onValueChange={(v) => onChange({ ...edit, values: { ...edit.values, [r]: v } })}
            helper={edit.values[r] !== now[r] ? `Now ${now[r]}` : undefined}
          />
        ))}
      </div>
      <Input
        label="Reason" required
        type="multiline"
        placeholder="Why this changes"
        value={edit.reason}
        onValueChange={(reason) => onChange({ ...edit, reason })}
      />
      <div className="hc-ad03-editor__bar">
        <p className="hc-small hc-muted">{changed ? 'Logged to the System audit log with your reason.' : 'Change a role’s value to save.'}</p>
        <div className="hc-support-actions">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!changed || !edit.reason.trim()} onClick={onSave}>
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
