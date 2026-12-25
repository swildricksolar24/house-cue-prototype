import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { CodeEntry } from '../../../components/CodeEntry/CodeEntry';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  CHANNELS,
  HALT_TARGETS,
  PAUSED,
  haltAgent,
  releaseHalt,
  seedFigmaHalts,
  seedFigmaRelease,
  useKillSwitch,
  type AgentChannel,
  type Halt,
  type HaltScope,
} from './_agent-data';
import './AD24-agent-kill-switch.css';

const SCOPES: { id: HaltScope; title: string; description?: string }[] = [
  { id: 'global', title: 'Global', description: 'All agent actions, all homes and metros' },
  { id: 'channel', title: 'Channel', description: 'Voice, text, email or booking' },
  { id: 'home', title: 'One home' },
  { id: 'vendor', title: 'One vendor' },
  { id: 'skill', title: 'One skill', description: 'Halt one skill everywhere · plans in the skills registry' },
];

const isScope = (s: string | null): s is HaltScope => SCOPES.some((x) => x.id === s);
const isChannel = (c: string | null): c is AgentChannel => CHANNELS.some((x) => x.id === c);
const targetsFor = (scope: HaltScope | '') => (scope === 'home' || scope === 'vendor' || scope === 'skill' ? HALT_TARGETS[scope] : []);
const nowLabel = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Halt voice calls now", "Halt all agent actions now" … */
function haltButton(scope: HaltScope | '', channel: AgentChannel | '') {
  if (scope === 'global') return 'Halt all agent actions now';
  if (scope === 'channel') return channel ? `Halt ${CHANNELS.find((c) => c.id === channel)!.halt} now` : 'Halt channel now';
  if (scope === 'home') return 'Halt this home now';
  if (scope === 'vendor') return 'Halt this vendor now';
  if (scope === 'skill') return 'Halt this skill now';
  return 'Halt now';
}

/** "Release voice calls", "Release Desert Peak Cooling" … */
function releaseButton(h: Halt | undefined) {
  if (!h) return 'Release';
  if (h.scope === 'global') return 'Release all agent actions';
  if (h.scope === 'channel') return `Release ${CHANNELS.find((c) => c.id === h.channel)?.halt ?? 'channel'}`;
  return `Release ${h.label.split(' · ').slice(1).join(' · ')}`;
}

/** "voice" in "The 37 paused voice actions …" */
const pausedNoun = (h: Halt | undefined) => (h?.scope === 'channel' ? `${h.channel} ` : h?.scope === 'global' ? 'agent ' : '');

/**
 * AD24 Agent kill switch — Figma web 215:4509 (J4 Admin, AI agent, AW16) with the branches 233:13650 "Halted + Release"
 * (?state=halted) and 233:14028 "Released" (?state=released). Any admin can halt the agent (global, a channel, one
 * home, one vendor or one skill) with a reason and a two-factor code, and release it with a note. Nav: AI agent.
 * The status survives navigation (_agent-data.ts `useKillSwitch()`, session key hc-admin-kill-switch), so other pages
 * can say the agent is halted (AD10 shows a banner).
 * Review change (redesign for the ~726px content column): Figma draws the form card with a 460px column beside it (the
 * two banners, the button and the logging note). Here that column goes under the card, in the same order.
 * Review change (forms start blank): Figma draws Channel · Voice chosen and the reason filled in. Here nothing is chosen
 * and the reason and code are empty; the helper menu's Admin Demo fills Figma's values. The button names what will be
 * halted ("Halt voice calls now" once Channel · Voice is chosen; "Halt now" before a scope is chosen). The channel
 * chips show only while Channel is chosen; the Home or vendor select is off unless One home, One vendor or One skill
 * is chosen (for One skill it lists the skills, "Skill: Verify" …). Opened from a flagged action on AD10, the scope and
 * target come chosen from the address (?scope=home&target=… or ?scope=channel&channel=voice).
 * Review change (actions): the halt button checks the scope, reason and code (errors under the fields), then halts:
 * the page shows the halted view (Figma 233:13650) with a success note. ?state=halted opened directly shows Figma's two
 * halts (voice calls at 2:14 PM, Desert Peak Cooling at 11:02 AM).
 * Review change (halted view): Figma's select shows "Skill: Verify" though no Verify halt is listed; here it picks which
 * active halt to release (the first by default, matching Figma's "Release voice calls"), and the info banner and the
 * button follow it. "Add a halt" (header) opens the halt form under the release card, since Figma's "2 active halts"
 * needs a way to add a second. Releasing the last halt shows the normal page with the released note (Figma 233:14028,
 * whose caption says release restores agent outreach and both are logged to AD16): a success banner with the release
 * note and a link to the System audit log (AD16). The subtitle reads "status: running" again.
 * Review change: the subtitle's "since" is the newest halt's time, as Figma draws it ("since 2:14 PM").
 * Review change: a Global halt also turns on the prototype's Agent paused switch (prototype/agentPaused.ts), so the
 * homeowner apps show the agent paused and Emergency opens in its call-directly state; releasing it turns it off.
 * Review change: "plans in AD42" and "logged to AD16" read "plans in the skills registry" and "logged to the system audit log" (screen codes in Figma). A One skill halt is the same halt the Agent skills registry (AD42) shows, and its skills are AD42's nine; every halt and release is written to the System audit log (AD16) under Kill switch.
 */
export default function AgentKillSwitch(_: ScreenProps) {
  const [params, setParams] = useSearchParams();
  const ks = useKillSwitch();
  const state = params.get('state');

  // A branch opened directly (the prototype bar's state menu) shows Figma's situation
  useEffect(() => {
    if (state === 'halted' && !ks.halted) seedFigmaHalts();
    if (state === 'released' && (ks.halted || !ks.released)) seedFigmaRelease();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const askedScope = params.get('scope');
  const askedChannel = params.get('channel');
  const [scope, setScope] = useState<HaltScope | ''>(isScope(askedScope) ? askedScope : '');
  const [channel, setChannel] = useState<AgentChannel | ''>(isChannel(askedChannel) ? askedChannel : '');
  const [target, setTarget] = useState(params.get('target') ?? '');
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('');
  const [tried, setTried] = useState(false);

  const [releaseId, setReleaseId] = useState('');
  const [releaseNote, setReleaseNote] = useState('');
  const [releaseCode, setReleaseCode] = useState('');
  const [releaseTried, setReleaseTried] = useState(false);

  const [note, setNote] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [releasedHidden, setReleasedHidden] = useState(false);

  const setState = (s: string | null) => {
    const next = new URLSearchParams(params);
    ['scope', 'channel', 'target'].forEach((k) => next.delete(k));
    if (s) next.set('state', s);
    else next.delete('state');
    setParams(next, { replace: true });
  };

  /* ---------- Halt ---------- */
  const targets = targetsFor(scope);
  const haltErrors = {
    scope: !scope ? 'Choose what to halt' : scope === 'channel' && !channel ? 'Choose a channel' : null,
    target: targets.length && !targets.some((t) => t.id === target) ? (scope === 'skill' ? 'Choose a skill' : `Choose a ${scope}`) : null,
    reason: !reason.trim() ? 'Enter a reason' : null,
    code: code.length < 6 ? 'Enter the 6-digit code' : null,
  };
  const haltValid = !Object.values(haltErrors).some(Boolean);

  const halt = () => {
    setTried(true);
    if (!haltValid || !scope) return;
    const t = targets.find((x) => x.id === target);
    const c = CHANNELS.find((x) => x.id === channel);
    const label =
      scope === 'global'
        ? 'All agent actions · all homes and metros'
        : scope === 'channel'
          ? `${c!.noun} · all homes`
          : `${SCOPES.find((s) => s.id === scope)!.title} · ${scope === 'skill' ? t!.label.replace('Skill: ', '') : t!.label.split(' · ')[0]}`;
    const paused = scope === 'global' ? PAUSED.global : scope === 'channel' ? PAUSED[channel as AgentChannel] : t!.paused;
    const at = nowLabel();
    haltAgent({ scope, channel: scope === 'channel' ? (channel as AgentChannel) : undefined, target: t?.id, label, at, by: 'Admin', paused, reason: reason.trim() });
    setNote(`${label} halted at ${at}. ${plural(paused, 'queued action', 'queued actions')} paused. Logged to the system audit log with your admin ID and reason.`);
    setScope('');
    setChannel('');
    setTarget('');
    setReason('');
    setCode('');
    setTried(false);
    setAddOpen(false);
    setReleaseId('');
    setReleasedHidden(false);
    setState(null);
  };

  /* ---------- Release ---------- */
  const chosen = ks.halts.find((h) => h.id === releaseId) ?? ks.halts[0];
  const releaseErrors = { note: !releaseNote.trim() ? 'Enter a release note' : null, code: releaseCode.length < 6 ? 'Enter the 6-digit code' : null };
  const release = () => {
    setReleaseTried(true);
    if (!chosen || releaseErrors.note || releaseErrors.code) return;
    const left = ks.halts.length - 1;
    releaseHalt(chosen.id, releaseNote.trim(), nowLabel());
    setReleaseNote('');
    setReleaseCode('');
    setReleaseTried(false);
    setReleaseId('');
    setReleasedHidden(false);
    if (left > 0) setNote(`${chosen.label} released. ${plural(left, 'halt is', 'halts are')} still active.`);
    else {
      setNote(null);
      setAddOpen(false);
      setState('released');
    }
  };

  useDemoActions(
    ks.halted && !addOpen
      ? [
          {
            label: 'Admin Demo',
            onClick: () => {
              setReleaseNote('Disclosure line restored in v8; spot-checked 10 calls');
              setReleaseCode('482913');
            },
          },
        ]
      : [
          {
            label: 'Admin Demo',
            onClick: () => {
              setScope('channel');
              setChannel('voice');
              setTarget('');
              setReason('AI calls missing disclosure line after update');
              setCode('482913');
            },
          },
        ],
  );

  /* ---------- Pieces ---------- */
  const haltForm = (
    <>
      <Card className="hc-ad24-card">
        <h2 className="hc-large-bold" id="hc-ad24-scope">
          Scope
          <RequiredMark />
        </h2>
        <div className="hc-ad24-options" role="radiogroup" aria-labelledby="hc-ad24-scope">
          {SCOPES.map((s) => (
            <div key={s.id} className="hc-ad24-option">
              <OptionCard
                title={s.title}
                description={s.description}
                selected={scope === s.id}
                onClick={() => {
                  setScope(s.id);
                  if (s.id !== scope) setTarget('');
                }}
              />
              {s.id === 'channel' && scope === 'channel' && (
                <ChipGroup role="radiogroup" aria-label="Channel">
                  {CHANNELS.map((c) => (
                    <Chip key={c.id} role="radio" aria-checked={channel === c.id} selected={channel === c.id} onClick={() => setChannel(c.id)}>
                      {c.label}
                    </Chip>
                  ))}
                </ChipGroup>
              )}
            </div>
          ))}
        </div>
        {tried && haltErrors.scope && <p className="hc-small hc-ad24-error">{haltErrors.scope}</p>}
        <Select
          label="Home, vendor or skill"
          required={targets.length > 0}
          placeholder={scope === 'skill' ? 'Skill (for the One skill scope)' : 'Home or vendor (for One home / One vendor scopes)'}
          options={targets.map((t) => ({ value: t.id, label: t.label }))}
          value={targets.some((t) => t.id === target) ? target : ''}
          onValueChange={setTarget}
          disabled={!targets.length}
          error={tried && targets.length ? haltErrors.target : undefined}
        />
        <Input label="Reason" required value={reason} onValueChange={setReason} error={tried ? haltErrors.reason : undefined} />
        <CodeEntry
          label="Two-factor code" required
          helper="From your authenticator app"
          value={code}
          onValueChange={setCode}
          error={tried ? haltErrors.code : undefined}
          className="hc-ad24-code"
        />
      </Card>
      <Banner tone="error" title="This takes effect immediately">
        Queued actions in this scope pause and wait. Homeowners see that the agent can’t do this right now and can still act themselves.
      </Banner>
      <Banner tone="warning" title="Active emergencies">
        Homeowners with open emergencies are told to call vendors directly and see their phone numbers. Support does not dispatch by hand.
      </Banner>
      <div className="hc-ad24-submit">
        <Button onClick={halt}>{haltButton(scope, channel)}</Button>
        <p className="hc-small hc-muted">Any admin can halt or release. Logged to the system audit log with your admin ID and reason.</p>
      </div>
    </>
  );

  const releaseView = (
    <>
      <Card className="hc-ad24-card">
        <h2 className="hc-large-bold">Active halts</h2>
        <div className="hc-ad24-halts">
          {ks.halts.map((h) => (
            <ListRow
              key={h.id}
              title={h.label}
              description={`Halted ${h.at} by ${h.by} · ${plural(h.paused, 'queued action', 'queued actions')} paused · reason: ${h.reason}`}
            />
          ))}
        </div>
        <Select
          label="Halt to release"
          hideLabel
          placeholder=""
          options={ks.halts.map((h) => ({ value: h.id, label: h.label }))}
          value={chosen?.id ?? ''}
          onValueChange={setReleaseId}
        />
        <Input label="Release note" required value={releaseNote} onValueChange={setReleaseNote} error={releaseTried ? releaseErrors.note : undefined} />
        <CodeEntry
          label="Two-factor code" required
          helper="From your authenticator app"
          value={releaseCode}
          onValueChange={setReleaseCode}
          error={releaseTried ? releaseErrors.code : undefined}
          className="hc-ad24-code"
        />
      </Card>
      <Banner tone="info" title="Release resumes queued actions in order">
        The {chosen?.paused} paused {pausedNoun(chosen)}actions resume in the order they were queued. Any whose window expired during the halt are skipped and
        the homeowner is told.
      </Banner>
      <Banner tone="warning" title="Emergencies during the halt">
        Homeowners with open emergencies were shown their pros’ numbers to call directly (C22). Support does not dispatch by hand.
      </Banner>
      <div className="hc-ad24-submit">
        <Button onClick={release}>{releaseButton(chosen)}</Button>
        <p className="hc-small hc-muted">Any admin can halt or release. Logged to the system audit log with your admin ID and reason.</p>
      </div>
    </>
  );

  const subtitle = ks.halted
    ? `Status: halted · ${plural(ks.halts.length, 'active halt', 'active halts')} · since ${ks.halts[0].at}`
    : 'Halt and release agent actions · any admin · status: running';

  return (
    <AdminPage
      active="ai-agent"
      breadcrumb={useAdminCrumb('Agent kill switch')}
      title="Agent kill switch"
      subtitle={subtitle}
      actions={
        ks.halted ? (
          <Button variant="secondary" onClick={() => setAddOpen(!addOpen)} aria-expanded={addOpen}>
            {addOpen ? 'Cancel new halt' : 'Add a halt'}
          </Button>
        ) : undefined
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      {!ks.halted && ks.released && !releasedHidden && (
        <Banner tone="success" title={`Released · ${ks.released.label}`} onClose={() => setReleasedHidden(true)}>
          Release restores agent outreach: the {ks.released.paused} paused actions resume in the order they were queued. Released {ks.released.at} by Admin ·
          note: {ks.released.note}. Halt and release are logged to the system audit log and cannot be deleted.{' '}
          <Link className="hc-link" to={adminPath('AD16', '?from=kill-switch')}>
            System audit log
          </Link>
        </Banner>
      )}
      {ks.halted ? (
        <>
          {releaseView}
          {addOpen && (
            <section className="hc-ad24-add" aria-label="Add a halt">
              <h2 className="hc-large-bold">Add a halt</h2>
              {haltForm}
            </section>
          )}
        </>
      ) : (
        haltForm
      )}
    </AdminPage>
  );
}
