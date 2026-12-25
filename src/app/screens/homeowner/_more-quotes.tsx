import { useState } from 'react';
import { Icon } from '../../../components/Icon/Icon';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { listJoin, plural } from '../../format';
import { useAgentPaused } from '../../prototype/agentPaused';
import { useNewUser } from '../../prototype/newUser';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { FormDialog } from '../../shells/EditDialog';
import { setProjectState, type Project } from './_project-data';
import { saveProjectEdit, type ProjectEdit } from './_project-edits';
import { withLog } from './_project-state';
import { MIN_TOP, readTop, topError, topMissing, WhatMatters } from './_quote-choices';
import { tellVendors, toldText, vendorsToTell } from './_request-changes';
import { requestKinds } from './_request-quotes';
import { ChoiceChips } from './_task-fields';
import { bestVendors, vendorDirectory, VendorPicker } from './_vendor-picker';
import { OTHER_KIND, WORK_KINDS } from './_work-kinds';

/**
 * Review change (quote page): Get More Quotes asks how many more, who picks them (your agent, or you) and what matters most
 * now, before anyone is asked. (It used to ask one more pro as soon as it was clicked.) Your agent's picks are shown as you
 * change it. What matters most is the request's own, so changing it here changes the request, and the pros who have it are told.
 */
const names = (v?: string) => (v ? v.split('|') : []);
export const askedNames = (p: Project) => [...p.quotes.map((q) => q.pro), ...(p.mine.recommended ?? []).map((r) => r.name)];

export function MoreQuotesDialog({ p, edit, onDone, onCancel }: { p: Project; edit?: ProjectEdit; onDone: (message: string) => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const paused = useAgentPaused();
  const job = getOwnerJob(p.id);
  const kinds = requestKinds(p, edit?.request?.kinds ?? job?.kinds).filter((k) => WORK_KINDS.includes(k));
  const has = askedNames(p);
  const startTop = p.priorities.join('|');
  // You handle this one, so your agent stays out of it
  const mineOnly = p.selfRun || paused;
  const agentPicks = (v: Record<string, string>) => bestVendors(fresh, kinds, readTop(v.top), has, Number(v.count)).map((x) => x.name);
  const chosen = (v: Record<string, string>) => (v.who === 'agent' ? agentPicks(v) : names(v.picked));
  return (
    <FormDialog
      title="Get More Quotes"
      description={`${plural(p.quotes.length, 'pro')} asked so far. New quotes show next to the others.`}
      width="wide"
      sectionsLayout="cards"
      sections={[
        { id: 'count', title: 'How Many More Quotes' },
        { id: 'top', title: 'What You’re Looking For', required: () => true, hint: 'At least your top 3, in order. It decides who’s asked, and the pros see it.' },
        { id: 'who', title: 'Who Picks Them', required: (v) => mineOnly || v.who === 'me' },
      ]}
      fields={[
        { key: 'count', label: 'How Many More Quotes', section: 'count', field: { kind: 'custom', render: (value, onChange) => <div className="hc-mq-count"><ChoiceChips label="How Many More Quotes" options={['1', '2', '3', '4', '5']} value={value} onChange={onChange} other={false} keep /></div> } },
        { key: 'top', label: 'What Matters Most', section: 'top', missingText: topMissing, validate: topError, field: { kind: 'custom', render: (value, onChange, _v, error) => <WhatMatters value={value} onChange={onChange} error={error} /> } },
        {
          key: 'who',
          label: 'Who Picks Them',
          section: 'who',
          showIf: () => !mineOnly,
          field: {
            kind: 'custom',
            render: (value, onChange, v) => (
              <div className="hc-task-field">
                <div role="radiogroup" aria-label="Who picks them" className="hc-rq-who">
                  <OptionCard icon="agent" title="My Agent Picks Them" description="The best ones near you for what matters most." selected={value === 'agent'} onClick={() => onChange('agent')} />
                  <OptionCard icon="account" title="I’ll Pick Them" description="Search every vendor and choose the ones you want." selected={value === 'me'} onClick={() => onChange('me')} />
                </div>
                {value === 'agent' && (
                  <p className="hc-small hc-mq-next" aria-live="polite">
                    <Icon name="sparkle" size={16} />
                    <span>{agentPicks(v).length ? `Your agent would ask ${listJoin(agentPicks(v))}.` : 'Everyone near you who does this work has been asked. Pick them yourself, or recommend a pro.'}</span>
                  </p>
                )}
              </div>
            ),
          },
        },
        {
          key: 'picked',
          label: 'Vendors',
          section: 'who',
          showIf: (v) => mineOnly || v.who === 'me',
          missingText: 'Pick at least one vendor.',
          field: {
            kind: 'custom',
            render: (value, onChange, v, error, set) => {
              const on = names(value);
              const toggle = (n: string) => {
                const next = on.includes(n) ? on.filter((x) => x !== n) : [...on, n];
                onChange(next.join('|'));
                // Picking more than you said is asking for more
                if (next.length > Number(v.count)) set?.('count', String(Math.min(5, next.length)));
              };
              return (
                <div className="hc-rq-vendors" tabIndex={-1} aria-invalid={!!error || undefined}>
                  {on.length > 0 && (
                    <ul className="hc-rq-asked">
                      {on.map((n) => (
                        <li key={n}>
                          <span className="hc-small-bold">{n}</span>
                          <button type="button" className="hc-mq-off hc-small hc-focus-ring" aria-label={`Take ${n} off`} onClick={() => toggle(n)}>
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <VendorPicker fresh={fresh} kinds={kinds} top={readTop(v.top)} ticked={on} exclude={has} onToggle={toggle} />
                  <p className={error ? 'hc-small hc-task-field__error' : 'hc-small hc-muted'} role={error ? 'alert' : undefined} aria-live="polite">
                    {error ?? (on.length < Number(v.count) ? `${on.length} of ${v.count} picked.` : `${plural(on.length, 'vendor')} picked.`)}
                  </p>
                </div>
              );
            },
          },
        },
      ]}
      values={{ count: '2', top: startTop, who: mineOnly ? 'me' : 'agent', picked: '' }}
      submitLabel="Ask for Quotes"
      summary={(v) => {
        const n = chosen(v).length;
        const tell = v.top !== startTop && readTop(v.top).length >= MIN_TOP ? vendorsToTell(p).length : 0;
        return [n ? `Asks ${plural(n, 'more pro')}` : 'No one picked yet', tell > 0 && `${plural(tell, 'vendor')} will be told what matters most changed`].filter(Boolean).join(' · ');
      }}
      onSave={(v) => {
        const added = chosen({ ...v, who: mineOnly ? 'me' : v.who });
        const by = !mineOnly && v.who === 'agent' ? ('agent' as const) : ('you' as const);
        if (!added.length) return;
        let told: string[] = [];
        if (v.top !== startTop) {
          if (job) updateOwnerJob(p.id, { priorities: readTop(v.top) });
          else saveProjectEdit(p.id, { ...edit, request: { ...edit?.request, priorities: readTop(v.top) } });
          told = tellVendors(p, [`What matters most is now ${listJoin(readTop(v.top).map((x) => x.toLowerCase()))}.`]);
        }
        setProjectState(p.id, (s) => withLog({ ...s, invited: [...(s.invited ?? []), ...added.map((name) => ({ name, by }))] }, `You shared your request with ${listJoin(added)}`, [by === 'agent' && 'Picked by your agent.', toldText(told)].filter(Boolean).join(' ') || undefined));
        onDone([by === 'agent' ? `Your agent asked ${listJoin(added)}.` : `Asked ${listJoin(added)} for a quote.`, toldText(told)].filter(Boolean).join(' '));
      }}
      onCancel={onCancel}
    />
  );
}

/**
 * Review change (was Add a Pro You Know): recommends a pro who isn't on HouseCue. They're invited to join, and this request
 * is the first one waiting for them. It counts as a recommendation too (My Contributions, C91). One who's on HouseCue
 * already is just asked for a quote.
 */
export function RecommendProDialog({ p, edit, onDone, onCancel }: { p: Project; edit?: ProjectEdit; onDone: (message: string) => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const [everyone] = useState(() => vendorDirectory(fresh).map((x) => x.name));
  const kind = requestKinds(p, edit?.request?.kinds ?? getOwnerJob(p.id)?.kinds)[0];
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const onHouseCue = (name?: string) => everyone.find((n) => same(n, name ?? ''));
  return (
    <FormDialog
      title="Recommend a Pro"
      description="Know someone good who isn’t on HouseCue? We’ll invite them, with this as their first request."
      width="wide"
      fields={[
        { key: 'name', label: 'Business Name', field: { kind: 'text', placeholder: 'e.g. Desert Door & Glass' }, missingText: 'Enter the business name.', validate: (x) => (askedNames(p).some((n) => same(n, x)) ? 'They already have this request.' : undefined) },
        { key: 'trade', label: 'Kind of Work', field: { kind: 'select', options: [...new Set([...WORK_KINDS, OTHER_KIND])] } },
        { key: 'contact', label: 'Phone or Email', optional: (v) => !!onHouseCue(v.name), field: { kind: 'text', placeholder: 'e.g. 602-555-0147' }, missingText: 'Enter a phone number or email, so we can invite them.', validate: (x) => (/^\S+@\S+\.\S+$/.test(x) || x.replace(/\D/g, '').length >= 10 ? undefined : 'Enter a full phone number or an email address.') },
        { key: 'why', label: 'Why Do You Recommend Them?', optional: true, field: { kind: 'text', placeholder: 'e.g. Fixed our gate last year, on time and fair' } },
        {
          key: 'preview',
          label: 'What They Get',
          optional: true,
          field: {
            kind: 'custom',
            render: (_x, _c, v) =>
              onHouseCue(v.name) ? (
                <div className="hc-proj-agent">
                  <Icon name="information" size={20} />
                  <p className="hc-medium">{onHouseCue(v.name)} is already on HouseCue, so we’ll just ask them for a quote.</p>
                </div>
              ) : (
                <div className="hc-mq-invite">
                  <span className="hc-input__label">What We Send Them</span>
                  <p className="hc-medium">
                    “A homeowner near you recommended {v.name?.trim() || 'you'} on HouseCue, and has a first job for you: <strong>{p.title}</strong>
                    . Join free to see it and send your quote.”
                  </p>
                  <p className="hc-small hc-muted">Your name and address aren’t in the invite. HouseCue checks their license, insurance and background when they join.</p>
                </div>
              ),
          },
        },
      ]}
      values={{ name: '', trade: WORK_KINDS.includes(kind) ? kind : OTHER_KIND, contact: '', why: '' }}
      submitLabel="Send Invite"
      onSave={(v) => {
        const known = onHouseCue(v.name);
        if (known) {
          setProjectState(p.id, (s) => withLog({ ...s, invited: [...(s.invited ?? []), { name: known, by: 'you' }] }, `You shared your request with ${known}`));
          return onDone(`${known} is already on HouseCue, so we asked them for a quote.`);
        }
        setProjectState(p.id, (s) => withLog({ ...s, recommended: [...(s.recommended ?? []), { name: v.name, trade: v.trade, contact: v.contact, why: v.why || undefined }] }, `You recommended ${v.name} to HouseCue`, 'We invited them, with this as their first request.'));
        onDone(`Invited ${v.name}. They can quote as soon as they join.`);
      }}
      onCancel={onCancel}
    />
  );
}
