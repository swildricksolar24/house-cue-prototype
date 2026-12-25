import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { HALT_TARGETS, haltAgent, releaseHalt, useKillSwitch } from './_agent-data';
import { HOME_PLANS, VENDOR_PLANS, releaseSkill, setPlanSwitch, useSkills, type SkillNow } from './_beta-data';
import './AD42-agent-skills-registry.css';

type Note = { title: string; text: string };
type HaltForm = { skill: string; reason: string; code: string };

/**
 * AD42 Agent skills registry — Figma web 486:74858 (J4 Admin, "Agent skills and beta oversight (Nov 17)", AW37; flow
 * "Skills registry → kill switch (AW37, AW16)", whose next step is AD24 with the "One skill" scope). One HouseCue agent,
 * nine skills: each skill's switch per plan (Free, Member, Landlord; the vendor app's Free and Pro), its status, and a
 * per-skill kill switch (Halt / Release). Nav: AI agent. Data and session state: _beta-data.ts (useSkills).
 * Review change (fit to the content column): Status sits beside the skill's name (Figma: its own 150px column), so the
 * five columns fit the ~726px column without scrolling; the plan columns are 80px (Figma: 96px).
 * Review change: Halt opens its confirm step in a row under the skill (Figma: "Halt opens a confirm step (reason +
 * 2FA)", not drawn): Reason (required) and the two-factor code, both blank (Admin Demo on the helper menu fills them),
 * then "Halt <skill> everywhere". The skill turns "Halted · everywhere", its plan switches lock (disabled, with a lock
 * icon) and the button becomes Release, which restores it; a success note says what changed. The halt's reason and time
 * show under the skill's line.
 * Review change: a plan switch turns the skill on or off for that plan at once, with a note; a skill with every plan off
 * reads "Off · every plan" (Figma: all switches on, no such state).
 * Review change: screen codes become page names: the header button reads "Open kill switch" (Figma: "Open kill switch
 * (AD24)") and opens the Agent kill switch with ?from=skills; the subtitle and the note under the tables say "the system
 * audit log" and "the kill switch's" (Figma: "AD16", "the AD24"). The success notes link to the System audit log (AD16).
 * Review change: the vendor skills start halted with a reason and time (Figma: "Halted · vendor app", no reason drawn).
 * Review change: Halt here is the kill switch's One skill halt: it appears in AD24's Active halts and the System audit log, and Release on either page releases it.
 */
/** "2:14 PM", as the kill switch (AD24) writes its halt times */
const timeNow = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export default function AgentSkillsRegistry(_: ScreenProps) {
  const skills = useSkills();
  const killSwitch = useKillSwitch();
  const crumb = useAdminCrumb('Agent skills registry');
  const [form, setForm] = useState<HaltForm | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const homeSkills = skills.filter((s) => s.app === 'home');
  const vendorSkills = skills.filter((s) => s.app === 'vendor');
  const formSkill = skills.find((s) => s.id === form?.skill);

  useDemoActions(
    form && formSkill
      ? [
          {
            label: 'Admin Demo',
            onClick: () =>
              setForm({
                ...form,
                reason: `${formSkill.name} acting outside its plan after the Nov 17 release`,
                code: '482913',
              }),
          },
        ]
      : [],
  );

  const toggle = (s: SkillNow, plan: string, on: boolean) => {
    setPlanSwitch(s.id, plan, on);
    setNote({
      title: `${s.name} ${on ? 'on' : 'off'} for ${plan}`,
      text: on ? `${plan} accounts can use ${s.name} again.` : `${plan} accounts no longer get ${s.name}.`,
    });
  };

  const release = (s: SkillNow) => {
    // A halt made here or on the kill switch (AD24) is one halt: release it there too
    const ks = killSwitch.halts.find((h) => h.scope === 'skill' && h.target === s.id);
    if (ks) releaseHalt(ks.id, 'Released in the Agent skills registry', timeNow());
    else releaseSkill(s.id);
    if (form?.skill === s.id) setForm(null);
    setNote({ title: `${s.name} released`, text: 'The skill runs again on the plans switched on, and its plan switches unlock.' });
  };

  const confirmHalt = () => {
    if (!form || !formSkill) return;
    haltAgent({
      scope: 'skill',
      target: formSkill.id,
      label: `One skill · ${formSkill.name}`,
      at: timeNow(),
      by: 'Admin',
      paused: HALT_TARGETS.skill.find((t) => t.id === formSkill.id)?.paused ?? 0,
      reason: form.reason.trim(),
    });
    setForm(null);
    setNote({
      title: `${formSkill.name} halted everywhere`,
      text: 'Queued actions for this skill pause and wait. Its plan switches are locked until Release.',
    });
  };

  const table = (rows: SkillNow[], plans: readonly string[], head: string) => (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table hc-admin-table hc-ad42-table">
        <thead>
          <tr>
            <th scope="col">{head}</th>
            {plans.map((p) => (
              <th key={p} scope="col" className="hc-ad42-plan-col">
                {p}
              </th>
            ))}
            <th scope="col" className="hc-ad42-kill-col">
              Kill switch
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const open = form?.skill === s.id;
            const ready = !!form?.reason.trim() && /^\d{6}$/.test(form?.code ?? '');
            return (
              <Fragment key={s.id}>
                <tr className={open ? 'is-current' : undefined}>
                  <th scope="row">
                    <span className="hc-admin-cell">
                      <span className="hc-ad42-name">
                        <span>{s.name}</span>
                        <StatusPill label={s.status.label} tone={s.status.tone} />
                      </span>
                      <span className="hc-small hc-muted">{s.line}</span>
                      {s.halt && (
                        <span className="hc-small hc-muted">
                          Halted {s.halt.at} · {s.halt.reason}
                        </span>
                      )}
                    </span>
                  </th>
                  {plans.map((p) => (
                    <td key={p}>
                      <span className="hc-ad42-plan">
                        <Switch
                          aria-label={`${s.name} · ${p}`}
                          checked={s.on[p]}
                          disabled={!!s.halt}
                          onCheckedChange={(on) => toggle(s, p, on)}
                        />
                        {s.halt && <Icon name="lock" size={16} label="Locked until Release" />}
                      </span>
                    </td>
                  ))}
                  <td>
                    {s.halt ? (
                      <Button size="small" variant="destructive" onClick={() => release(s)}>
                        Release
                      </Button>
                    ) : (
                      <Button
                        size="small"
                        variant="destructive"
                        disabled={open}
                        onClick={() => setForm({ skill: s.id, reason: '', code: '' })}
                      >
                        Halt
                      </Button>
                    )}
                  </td>
                </tr>
                {open && form && (
                  <tr className="hc-ad42-form-row">
                    <td colSpan={plans.length + 2}>
                      <div className="hc-ad42-form" role="group" aria-label={`Halt ${s.name}`}>
                        <p className="hc-medium-semibold">Halt {s.name} everywhere?</p>
                        <p className="hc-small hc-muted">
                          Every plan, every metro. Queued actions for this skill pause and wait; people see that the agent
                          can’t do this right now and can still act themselves.
                        </p>
                        <div className="hc-ad42-fields">
                          <Input
                            label="Reason"
                            required
                            value={form.reason}
                            onValueChange={(v) => setForm({ ...form, reason: v })}
                          />
                          <Input
                            label="Two-factor code"
                            required
                            type="code"
                            placeholder="••••••"
                            helper="From your authenticator app"
                            value={form.code}
                            onValueChange={(v) => setForm({ ...form, code: v.replace(/\D/g, '').slice(0, 6) })}
                            className="hc-ad42-code"
                          />
                        </div>
                        <div className="hc-support-actions">
                          <Button size="small" variant="destructive" disabled={!ready} onClick={confirmHalt}>
                            Halt {s.name} everywhere
                          </Button>
                          <Button size="small" variant="secondary" onClick={() => setForm(null)}>
                            Cancel
                          </Button>
                        </div>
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
  );

  return (
    <AdminPage
      active="ai-agent"
      breadcrumb={crumb}
      title="Agent skills registry"
      subtitle="One HouseCue agent, nine skills. Turn a skill on or off per plan, or halt it everywhere. Changes log to the system audit log."
      actions={
        <Button variant="secondary" to={adminPath('AD24', '?from=skills')}>
          Open kill switch
        </Button>
      }
    >
      {note && (
        <Banner tone="success" title={note.title} onClose={() => setNote(null)}>
          {note.text} Logged to the{' '}
          <Link className="hc-ad42-link" to={adminPath('AD16', '?from=skills')}>
            system audit log
          </Link>
          .
        </Banner>
      )}
      {table(homeSkills, HOME_PLANS, 'Skill')}
      {table(vendorSkills, VENDOR_PLANS, 'Vendor app skill · vendor plans')}
      <p className="hc-small hc-muted">
        Plan switches turn a skill on or off for a plan. The kill switch is separate: Halt opens a confirm step (reason +
        2FA), uses the kill switch’s “One skill” scope, logs to the system audit log, and locks the plan switches until
        Release.
      </p>
    </AdminPage>
  );
}
