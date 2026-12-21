import { useState } from 'react';
import { OptionCard } from '../../components/OptionCard/OptionCard';
import { StatusPill } from '../../components/StatusPill/StatusPill';
import { FormDialog } from '../shells/EditDialog';
import { LinkPicker } from '../screens/homeowner/_link-picker';
import type { LinkGroup, LinkTarget } from '../screens/homeowner/_linked-docs';
import {
  ADDABLE,
  convoState,
  convosOf,
  linkPath,
  PARTIES,
  partyName,
  propertyLabel,
  REOPEN_LABEL,
  type Chat,
  type Conversation,
  type History,
  type ReopenWhy,
} from './store';

/**
 * Review change: the pop-ups of Messages (MessagesView): which conversation you're writing about, a new conversation,
 * a conversation's links, Reopen, and Add People. Not a screen.
 */

/** OptionCards as one choice, for a FormDialog custom field */
function Choice({ options, value, onChange, label }: { options: { id: string; title: string; description?: string }[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="hc-msgs-choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <OptionCard key={o.id} title={o.title} description={o.description} selected={value === o.id} onClick={() => onChange(o.id)} />
      ))}
    </div>
  );
}

export const NEW = '__new';

/**
 * Before writing after a quiet gap (or when the last conversation is closed): carry on with it, pick another open one,
 * or start a new one. Also opened from "Writing in" above the message box.
 */
export function ChooseConversationDialog({ chat, onPick, onCancel }: { chat: Chat; onPick: (convoId: string) => void; onCancel: () => void }) {
  const open = convosOf(chat.id).filter((c) => convoState(c).active);
  const current = open.find((c) => c.id === chat.current);
  const ordered = current ? [current, ...open.filter((c) => c !== current)] : open;
  const options = [
    ...ordered.map((c) => ({
      id: c.id,
      title: c === current ? `Continue: ${c.title}` : c.title,
      description: [c === current ? 'The last conversation' : convoState(c).label, c.quote, c.project].filter(Boolean).join(' · '),
    })),
    { id: NEW, title: 'Start a new conversation', description: 'Name it and link it to what it’s about' },
  ];
  return (
    <FormDialog
      title="What’s This About?"
      description={current ? `It’s been a while since your last message. Keep writing about ${current.title}, or pick another conversation.` : 'Pick the conversation this message belongs to, or start a new one.'}
      fields={[{ key: 'pick', label: 'Conversation', field: { kind: 'custom', render: (v, set) => <Choice label="Conversation" options={options} value={v} onChange={set} /> } }]}
      values={{ pick: ordered[0]?.id ?? NEW }}
      submitLabel="Continue"
      countsAsEdit={false}
      onSave={(v) => onPick(v.pick)}
      onCancel={onCancel}
    />
  );
}

/** Links as their paths: 2218 W Palm Ln › Garage › Water Heater */
export function LinkPaths({ links, property, fresh, className }: { links: LinkTarget[]; property?: string; fresh: boolean; className?: string }) {
  const paths = links.length ? links.map((l) => linkPath(l, property, fresh)) : property ? [[propertyLabel(property)]] : [];
  if (!paths.length) return <span className="hc-small hc-muted">Not linked yet</span>;
  return (
    <ul className={['hc-msgs-paths', className].filter(Boolean).join(' ')}>
      {paths.map((p, i) => (
        <li key={i} className="hc-small">
          {p.map((part, j) => (
            <span key={j}>
              {j > 0 && <span className="hc-msgs-paths__sep" aria-hidden> › </span>}
              <span className={j === p.length - 1 ? 'hc-msgs-strong' : undefined}>{part}</span>
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** A new conversation: its name and links (the room and property come with an appliance) */
export function NewConversationDialog({ groups, fresh, property, onSave, onCancel }: { groups: LinkGroup[]; fresh: boolean; property?: string; onSave: (title: string, links: LinkTarget[]) => void; onCancel: () => void }) {
  const [links, setLinks] = useState<LinkTarget[]>([]);
  return (
    <FormDialog
      title="New Conversation"
      description="A conversation keeps messages about one thing together. Link it to the most specific thing; its room and property come with it."
      fields={[{ key: 'title', label: 'Name', field: { kind: 'text', placeholder: 'e.g. Dishwasher leak' } }]}
      values={{ title: '' }}
      after={
        <div className="hc-msgs-linkfield">
          <LinkPicker groups={groups} value={links} onChange={setLinks} />
          {links.length > 0 && <LinkPaths links={links} property={property} fresh={fresh} />}
        </div>
      }
      submitLabel="Start Conversation"
      onSave={(v) => onSave(v.title.trim(), links)}
      onCancel={onCancel}
    />
  );
}

/** A conversation's name and your own links; the shared ones (quote, project, property) are shown, not changed */
export function EditLinksDialog({ convo, side, groups, fresh, onSave, onCancel }: { convo: Conversation; side: 'customer' | 'pro'; groups: LinkGroup[]; fresh: boolean; onSave: (title: string, links: LinkTarget[]) => void; onCancel: () => void }) {
  const [links, setLinks] = useState<LinkTarget[]>(convo.links[side]);
  const shared = [convo.quote && `Quote ${convo.quote}`, convo.project && `Project ${convo.project}`, convo.property && propertyLabel(convo.property)].filter(Boolean).join(' · ');
  return (
    <FormDialog
      title="Edit Links"
      description={side === 'customer' ? 'Your links are only yours: the pro sees the quote, project and property, not how you organize your home.' : 'Your links are only yours: the customer sees the quote, project and property.'}
      fields={[{ key: 'title', label: 'Name', field: { kind: 'text' } }]}
      values={{ title: convo.title }}
      after={
        <div className="hc-msgs-linkfield">
          {shared && (
            <div>
              <span className="hc-input__label">Shared With Both Sides</span>
              <p className="hc-small">{shared}</p>
            </div>
          )}
          <LinkPicker groups={groups} value={links} onChange={setLinks} />
          {side === 'customer' && <LinkPaths links={links} property={convo.property} fresh={fresh} />}
        </div>
      }
      submitLabel="Save Links"
      onSave={(v) => onSave(v.title, links)}
      onCancel={onCancel}
    />
  );
}

/** Reopen an inactive conversation: why (a claim or service issue also opens a claim on the project), and a note */
export function ReopenDialog({ convo, side, onSave, onCancel }: { convo: Conversation; side: 'customer' | 'pro'; onSave: (why: ReopenWhy, note: string) => void; onCancel: () => void }) {
  const whys: ReopenWhy[] = side === 'customer' ? ['question', 'warranty', 'service'] : ['question', 'follow-up'];
  const st = convoState(convo);
  return (
    <FormDialog
      title={`Reopen ${convo.title}`}
      description={side === 'customer' ? `${st.note ?? 'This conversation is inactive'}. Reopening lets you and the pro message here again.` : 'You can reopen it only about this job.'}
      fields={[
        {
          key: 'why',
          label: 'What’s It About?',
          field: {
            kind: 'custom',
            render: (v, set) => (
              <Choice
                label="What it's about"
                value={v}
                onChange={set}
                options={whys.map((w) => ({
                  id: w,
                  title: REOPEN_LABEL[w],
                  description: w === 'warranty' ? `Opens a warranty claim on ${convo.project}` : w === 'service' ? `Opens a service claim on ${convo.project}` : undefined,
                }))}
              />
            ),
          },
        },
        { key: 'note', label: 'Message', optional: true, field: { kind: 'text', placeholder: 'What do you need?' } },
      ]}
      values={{ why: whys[0], note: '' }}
      submitLabel="Reopen"
      onSave={(v) => onSave(v.why as ReopenWhy, v.note)}
      onCancel={onCancel}
    />
  );
}

const HISTORY: { id: History; title: string; description: string }[] = [
  { id: 'current', title: 'This conversation', description: 'From its start; earlier conversations stay hidden' },
  { id: 'all', title: 'All history', description: 'Every conversation in this chat' },
  { id: 'none', title: 'None', description: 'Only messages sent from now on' },
];

/** Add someone to a chat (your household; a pro's team), and the history they get */
export function AddPeopleDialog({ chat, viewer, current, onSave, onCancel }: { chat: Chat; viewer: string; current?: Conversation; onSave: (party: string, history: History) => void; onCancel: () => void }) {
  const can = (ADDABLE[viewer] ?? []).filter((p) => !chat.members.some((m) => m.id === p));
  const names = can.map((p) => `${PARTIES[p].name} · ${PARTIES[p].sub.split(' · ')[0]}`);
  return (
    <FormDialog
      title="Add People"
      description={can.length ? 'They join this chat. Choose how much of it they see.' : 'Everyone you can add is already in this chat.'}
      fields={
        can.length
          ? [
              { key: 'who', label: 'Person', field: { kind: 'select', options: names } },
              {
                key: 'history',
                label: 'History They See',
                field: {
                  kind: 'custom',
                  render: (v, set) => (
                    <Choice
                      label="History they see"
                      value={v}
                      onChange={set}
                      options={HISTORY.map((h) => (h.id === 'current' && current ? { ...h, title: `This conversation: ${current.title}` } : h))}
                    />
                  ),
                },
              },
            ]
          : []
      }
      values={{ who: names[0] ?? '', history: 'current' }}
      submitLabel={can.length ? 'Add to Chat' : 'Done'}
      cancelLabel={can.length ? 'Cancel' : null}
      onSave={(v) => (can.length ? onSave(can[names.indexOf(v.who)] ?? can[0], v.history as History) : onCancel())}
      onCancel={onCancel}
    />
  );
}

/** The people in a chat, as names (You first) */
export const memberNames = (chat: Chat, viewer: string) =>
  [viewer, ...chat.members.map((m) => m.id).filter((id) => id !== viewer)].map((id) => (id === viewer ? 'You' : partyName(id))).join(', ');

export function ConvoPill({ convo }: { convo: Conversation }) {
  const st = convoState(convo);
  return <StatusPill label={st.label} tone={st.tone} />;
}
