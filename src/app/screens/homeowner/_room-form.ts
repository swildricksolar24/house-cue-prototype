import type { FormDialogField } from '../../shells/EditDialog';
import { ROOM_TYPES, roomOwnName, type Room } from './_rooms';

/**
 * Review change: Add a Room and Edit (the pencil by a room's title) ask the same two things: Room Type, then an optional
 * Room Name. With a name, the name is the room's title; without one, its type is. An Other room has no type, so its
 * name is required. Level is no longer asked. Not a screen.
 */
export const ROOM_FORM_FIELDS: FormDialogField[] = [
  { key: 'type', label: 'Room Type', field: { kind: 'select', options: ROOM_TYPES }, otherField: false },
  { key: 'name', label: 'Room Name', field: { kind: 'text', placeholder: 'Optional, e.g. Kids’ bathroom' }, optional: true, showIf: (v) => v.type !== 'Other' },
  { key: 'otherName', label: 'Room Name', field: { kind: 'text', placeholder: 'e.g. Sunroom' }, showIf: (v) => v.type === 'Other' },
];

/** The form's values for a room (empty for a new one) */
export const roomFormValues = (r?: Room): Record<string, string> =>
  r ? { type: r.type ?? 'Other', name: r.type ? roomOwnName(r) : '', otherName: r.type ? '' : r.name } : { type: '', name: '', otherName: '' };

/** The room's type and title from the form */
export const fromRoomForm = (v: Record<string, string>): { type?: string; name: string } =>
  v.type === 'Other' ? { type: undefined, name: (v.otherName ?? '').trim() } : { type: v.type, name: (v.name ?? '').trim() || v.type };
