import { getManagers } from '../screens/homeowner/_managers';
import { chatsFor, OWNER, PARTIES, PRO, sideOf, type Chat, type Party } from './store';
import { landlordOf, rentersOf } from './viewer';

export type Addable = { id: string; party: Party };
const known = (id: string): Addable => ({ id, party: PARTIES[id] });
/** The pros someone already has a chat with */
const myPros = (viewer: string) => chatsFor(viewer).flatMap((c) => c.members.map((m) => m.id).filter((id) => PARTIES[id]?.role === 'pro'));

/**
 * Who can be added to a chat, by the side adding them: a homeowner's household, a pro's team, a landlord's managers and
 * tenants, a tenant's landlord. A landlord (or a homeowner renting out a home) can also bring a pro they work with into
 * the chat with their tenant. A tenant can't add a pro: that's the landlord's to allow.
 */
export function addableTo(chat: Chat, viewer: string): Addable[] {
  // Two pros are never in the same chat
  const pros = chat.kind === 'rental' && !chat.members.some((m) => PARTIES[m.id]?.role === 'pro') ? myPros(viewer).map(known) : [];
  const side = sideOf(viewer);
  const list: Addable[] =
    viewer === PRO
      ? ['dee', 'luis'].map(known)
      : side === 'landlord'
        ? [
            ...getManagers()
              .filter((m) => m.status === 'Active')
              .map((m) => ({ id: m.id, party: { name: m.name, role: 'landlord' as const, sub: 'Property manager' } })),
            ...(chat.kind === 'pro' ? rentersOf(viewer).map((r) => ({ id: r.id, party: { name: r.name, role: 'tenant' as const, sub: `Tenant · ${r.place}` } })) : []),
            ...pros,
          ]
        : side === 'tenant'
          ? [known(landlordOf(viewer))]
          : viewer === OWNER
            ? [known('jennifer'), ...pros]
            : [];
  return list.filter((p, i) => list.findIndex((x) => x.id === p.id) === i && !chat.members.some((m) => m.id === p.id));
}
