import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { portfolioTasks } from '../../data/sample';
import { MessagesView } from '../../messages/MessagesView';
import { useTenantPros } from '../../messages/allowed';
import { jobPlaceLabel } from '../../messages/rentalSample';
import { chatsFor, chatTitle, convosOf, getChat, isMember, replyLater, responder, useMessagesChanged, type Chat, type Conversation } from '../../messages/store';
import { currentViewer, landlordTenantConvo, rentersOf, tenantLandlordConvo } from '../../messages/viewer';
import { screenPath } from '../../prototype/journeys';
import { useAddedProperties, useCompanyName } from '../../prototype/portfolio';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useTenantRequests } from '../../prototype/tenantRequests';
import { FormDialog } from '../../shells/EditDialog';
import { MobileShell } from '../../shells/MobileShell';
import { markSeen } from '../../shells/navNews';
import { WebShell } from '../../shells/WebShell';
import { isUpkeepTask, portfolioJobs } from './_jobs';
import type { LinkGroup } from './_linked-docs';
import { tenantJobList } from './_tenant-jobs';

/**
 * A landlord's and a tenant's Messages (C19 at /landlord/… and /tenant/…; messages/MessagesView.tsx is the same view the
 * homeowner and the pro have). Not in Figma.
 * - Landlord: one chat per tenant, a conversation per project on their unit or per topic, and the chats with the pros on
 *   those projects. All / Tenants / Pros narrows the list. New Message starts one with any tenant.
 * - Tenant: the chat with their landlord, and with the pros coming to their home while the landlord allows it (the
 *   property's rules; otherwise those chats are read-only). They never see a price.
 * ?chat= opens a chat, ?c= one of its conversations, ?q= starts the search (every tenant asked the same thing).
 */
export function RentalMessages({ role }: { role: 'landlord' | 'tenant' }) {
  useMessagesChanged();
  useAddedProperties();
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const navigate = useNavigate();
  const company = useCompanyName();
  const { persona } = useTenantInvite();
  useTenantRequests(persona.tenantId);
  const allowed = useTenantPros();
  const viewer = currentViewer();
  const landlord = role === 'landlord';
  const [params, setParams] = useSearchParams();
  // Phone: the message box sits above the tab bar (MessagesView composerSlot)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    markSeen(`messages-${role}`);
  }, [role]);

  const chats = chatsFor(viewer);
  const asked = getChat(params.get('chat'));
  const chat = asked && isMember(asked, viewer) ? asked : undefined;
  const open = (id: string | null, convo?: string | null) => {
    const next = new URLSearchParams(params);
    next.delete('q');
    if (id) next.set('chat', id);
    else next.delete('chat');
    if (convo) next.set('c', convo);
    else next.delete('c');
    setParams(next, { replace: !mobile });
  };

  /* What a conversation can be linked to: the projects at that chat's rentals (a tenant: their own); a landlord's upkeep */
  const groups = (c: Chat): LinkGroup[] => {
    if (!landlord) return [{ group: 'Projects', options: tenantJobList(persona).map((j) => ({ kind: 'job', id: j.id, label: j.title, sub: j.status })) }];
    const places = [...new Set(convosOf(c.id).map((x) => x.property ?? ''))];
    const here = (property: string) => {
      const at = jobPlaceLabel(property);
      return places.some((p) => p === at || p.startsWith(`${at}, Unit `));
    };
    return [
      { group: 'Projects', options: portfolioJobs().filter((j) => !isUpkeepTask(j.stage) && here(j.property)).map((j) => ({ kind: 'job', id: j.id, label: j.title, sub: jobPlaceLabel(j.property) })) },
      { group: 'Upkeep Tasks', options: portfolioTasks.filter((t) => here(t.property)).map((t) => ({ kind: 'task', id: t.id, label: t.title, sub: t.due })) },
    ].filter((g) => g.options.length) as LinkGroup[];
  };

  /** The project a conversation is about: the tenant's project page, or its row on the landlord's Projects */
  const viewProject = (c: Conversation) => {
    const job = c.links.shared?.find((l) => l.kind === 'job');
    if (!job) return null;
    if (!landlord) {
      if (!tenantJobList(persona).some((j) => j.id === job.id)) return null;
      return () => navigate(`${screenPath('C18', 'tenant')}?job=${job.id}`);
    }
    // Not one of the projects on the list (a request sent this visit): nothing to open
    if (!portfolioJobs().some((x) => x.id === job.id)) return null;
    return () => navigate(`${screenPath('C86', 'landlord')}?job=${job.id}`);
  };
  const convoExtra = (c: Conversation) => {
    const go = viewProject(c);
    return go ? (
      <div>
        <Button variant="link" size="small" onClick={go}>
          View Project
        </Button>
      </div>
    ) : null;
  };

  const renters = landlord ? rentersOf(viewer) : [];
  const renterName = (r: (typeof renters)[number]) => `${r.name} · ${r.place}`;
  // A landlord with no tenants has no one to write to yet
  const canStart = landlord ? renters.length > 0 : !chats.some((c) => c.kind === 'rental');
  const start = canStart && (
    <Button leadingIcon="plus" onClick={() => setStarting(true)}>
      New Message
    </Button>
  );
  const dialog = starting && (
    <FormDialog
      title="New Message"
      description={landlord ? 'It starts a conversation in your chat with that tenant.' : `To ${company}, your landlord.`}
      fields={[
        ...(landlord ? [{ key: 'who', label: 'Tenant', field: { kind: 'select' as const, options: renters.map(renterName) } }] : []),
        { key: 'title', label: 'About', field: { kind: 'text' as const, placeholder: landlord ? 'e.g. Water off Tuesday morning' : 'e.g. Mailbox key' } },
        { key: 'text', label: 'Message', field: { kind: 'text' as const, placeholder: 'Write your message' } },
      ]}
      values={{ ...(landlord ? { who: renters.length === 1 ? renterName(renters[0]) : '' } : {}), title: '', text: '' }}
      submitLabel="Send"
      countsAsEdit={false}
      onSave={(v) => {
        // A conversation of its own, with its first message
        const about = { title: v.title.trim(), opening: { from: viewer, text: v.text.trim() }, fresh: true };
        const renter = renters.find((r) => renterName(r) === v.who);
        const made = landlord ? renter && landlordTenantConvo(viewer, renter, about) : tenantLandlordConvo(persona, about);
        setStarting(false);
        if (!made) return;
        open(made.chatId, made.convoId);
        // The other side answers in the prototype
        const other = responder(getChat(made.chatId)!, viewer);
        if (other) replyLater(made.chatId, made.convoId, other);
      }}
      onCancel={() => setStarting(false)}
    />
  );

  const empty = landlord ? (
    <StateBlock
      title="No messages yet"
      body={renters.length ? 'Each tenant gets a chat with you, and each project is a conversation in it.' : 'Add a property and invite its tenants. Each one gets a chat with you, and each project is a conversation in it.'}
      actionLabel={renters.length ? 'New Message' : 'Go to Portfolio'}
      onAction={() => (renters.length ? setStarting(true) : navigate(screenPath('C79', 'landlord')))}
    />
  ) : (
    <StateBlock
      title="No messages yet"
      body={`Your chat with ${company} starts with your first message, or when you report an issue.${allowed ? ' Pros coming to your home can message you here too.' : ''}`}
      actionLabel={`Message ${company}`}
      onAction={() => setStarting(true)}
    />
  );

  const view = (
    <MessagesView
      viewer={viewer}
      chats={chats}
      chatId={chat?.id ?? null}
      convoId={params.get('c')}
      onOpen={open}
      groups={groups}
      fresh={false}
      mobile={mobile}
      startQuery={params.get('q') ?? ''}
      searchHint={landlord ? 'Search by name, address or project' : 'Search by name or project'}
      convoExtra={convoExtra}
      rule={(c) => (landlord && c.kind === 'pro' ? <p className="hc-small hc-muted">Pay only in HouseCue: your hold, warranty and dispute help cover payments made in the app.</p> : null)}
      empty={empty}
      composerSlot={slot}
    />
  );

  if (mobile) {
    return (
      <MobileShell
        role={role}
        tab="messages"
        header={chat ? { title: chatTitle(chat, viewer), onBack: () => open(null), backInPage: true } : { title: 'Messages', showBack: false }}
        aboveBottom={chat ? <div ref={setSlot} /> : undefined}
      >
        {!chat && chats.length > 0 && start}
        {view}
        {dialog}
      </MobileShell>
    );
  }
  return (
    <WebShell role={role} nav="messages">
      <div className="hc-web">
        <header className="hc-c19-head">
          <h1 className="hc-h2">Messages</h1>
          {chats.length > 0 && start}
        </header>
        {view}
      </div>
      {dialog}
    </WebShell>
  );
}

