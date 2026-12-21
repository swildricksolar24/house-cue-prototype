import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import './_pro-property.css';

/**
 * Review change: how a pro tells properties apart. Under a property's address the pro sees their own nickname for it,
 * else the primary contact's name (who books and pays). The nickname is the pro's alone (the homeowner's nickname never
 * shows here); kept for the visit. Shown on a job (V12) and on People (_pro-people.tsx).
 */
const KEY = 'hc-pro-property-nicknames';
const signal = createSignal();

/** The primary contact at each property the pro works at (the sample jobs' and People's addresses) */
const CONTACTS: Record<string, string> = {
  '3142 E Example St, Phoenix': 'Pat Lopez',
  '1418 E Roosevelt St, Unit A': 'Corinne Vasquez',
  '2218 W Palm Ln, Phoenix': 'Marty McFly',
};

const nicknames = () => loadJson<Record<string, string>>('session', KEY, {});
export const proPropertyContact = (address: string) => CONTACTS[address] ?? '';
export const getProPropertyNickname = (address: string) => nicknames()[address] ?? '';
export function setProPropertyNickname(address: string, value: string) {
  const all = { ...nicknames() };
  if (value.trim()) all[address] = value.trim();
  else delete all[address];
  saveJson('session', KEY, all);
  signal.emit();
}

/** The line under an address: the pro's nickname, else the primary contact's name (re-renders when one changes) */
export function useProPropertyLabel() {
  signal.useChanges();
  return (address: string) => getProPropertyNickname(address) || proPropertyContact(address);
}

/** A property's address, the pro's nickname or the primary contact under it, and Add / Edit Nickname */
export function ProPropertyName({ address }: { address: string }) {
  signal.useChanges();
  const nickname = getProPropertyNickname(address);
  const contact = proPropertyContact(address);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    setProPropertyNickname(address, draft);
    setEditing(false);
  };
  return (
    <span className="hc-pro-property">
      <span className="hc-medium-semibold">{address}</span>
      {editing ? (
        <form className="hc-pro-property__edit" onSubmit={save}>
          <Input
            label="Property Nickname"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={contact ? `e.g. ${contact.split(' ').pop()} house` : 'e.g. Corner duplex'}
            helper={contact ? `Only you see it. Leave it blank to show ${contact}, the primary contact.` : 'Only you see it.'}
            autoFocus
          />
          <span className="hc-pro-property__buttons">
            <Button size="small" type="submit">
              Save
            </Button>
            <Button size="small" variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </span>
        </form>
      ) : (
        <span className="hc-pro-property__label">
          {(nickname || contact) && (
            <span className="hc-small hc-muted">
              <span className="hc-visually-hidden">{nickname ? 'Your nickname: ' : 'Primary contact: '}</span>
              {nickname || contact}
            </span>
          )}
          <Button
            variant="tertiary"
            size="small"
            aria-label={`${nickname ? 'Edit' : 'Add'} nickname for ${address}`}
            onClick={() => {
              setDraft(nickname);
              setEditing(true);
            }}
          >
            {nickname ? 'Edit Nickname' : 'Add Nickname'}
          </Button>
        </span>
      )}
    </span>
  );
}
