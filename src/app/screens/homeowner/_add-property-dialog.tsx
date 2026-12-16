import { useState } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import type { AccountHome } from '../../data/sample';
import { logActivity } from '../../prototype/activityLog';
import { setNickname } from '../../prototype/homeNickname';
import { useNewUser } from '../../prototype/newUser';
import { addProperty, PROPERTY_TYPES } from '../../prototype/properties';
import { FormDialog } from '../../shells/EditDialog';
import { RequiredMark } from '../../../components/Input/Input';
import './_properties.css';

/**
 * Review change: Add Property asks only for the address (with an optional Street Address 2 for an apartment, suite or
 * unit), a nickname, and what kind of property it is (Primary
 * Residence, Additional Residence, Rental Property; pick all that apply). The rest (home type, year built, rooms…) is
 * filled in on the property's page.
 */
export function AddPropertyDialog({ onSaved, onCancel }: { onSaved: (home: AccountHome) => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const [types, setTypes] = useState<string[]>([]);
  const [typeError, setTypeError] = useState(false);
  const toggle = (t: string) => {
    setTypes((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));
    setTypeError(false);
  };
  return (
    <FormDialog
      title="Add Property"
      submitLabel="Add Property"
      fields={[
        { key: 'address', label: 'Street Address', field: { kind: 'text', placeholder: 'e.g. 1418 E Roosevelt St' } },
        {
          key: 'address2',
          label: 'Street Address 2',
          field: { kind: 'text', placeholder: 'Apartment, suite or unit number' },
          optional: true,
        },
        { key: 'city', label: 'City', field: { kind: 'text', placeholder: 'e.g. Phoenix' } },
        { key: 'zip', label: 'ZIP', field: { kind: 'text', placeholder: '85006' }, validate: (v) => (/^\d{5}$/.test(v.trim()) ? undefined : 'Enter a 5-digit ZIP.') },
        { key: 'nickname', label: 'Nickname', field: { kind: 'text', placeholder: 'e.g. Lake house' }, optional: true },
      ]}
      values={{ address: '', address2: '', city: '', zip: '', nickname: '' }}
      after={
        <fieldset className="hc-properties-types">
          <legend className="hc-input__label">
            Property Type
            <RequiredMark />
          </legend>
          <ChipGroup>
            {PROPERTY_TYPES.map((t) => (
              <Chip key={t} selected={types.includes(t)} onClick={() => toggle(t)}>
                {t}
              </Chip>
            ))}
          </ChipGroup>
          {typeError && (
            <p className="hc-input__error" role="alert">
              Choose at least one.
            </p>
          )}
        </fieldset>
      }
      beforeSave={() => {
        if (types.length) return true;
        setTypeError(true);
        return false;
      }}
      onSave={(v) => {
        const home = addProperty(fresh, { address: v.address, address2: v.address2, city: v.city, zip: v.zip, types });
        if (v.nickname.trim()) setNickname(fresh, home.id, v.nickname);
        logActivity({ category: 'home', title: `Added ${v.nickname.trim() || home.address}`, detail: types.join(', ') });
        onSaved(home);
      }}
      onCancel={onCancel}
    />
  );
}
