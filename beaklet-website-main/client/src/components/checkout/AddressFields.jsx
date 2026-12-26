import { useState } from 'react';
import { INDIAN_STATES } from '../../content/indianStates.js';
import { SelectInput, TextInput } from './Inputs.jsx';

/** The delivery (or billing) address. `prefix` is "shipping" or "billing". */
export default function AddressFields({ prefix, value, errors, onChange }) {
  const [showLine2, setShowLine2] = useState(false);
  const field = (key) => ({
    name: `${prefix}.${key}`,
    value: value[key] || '',
    error: errors[`${prefix}.${key}`],
    onChange: (v) => onChange(key, v),
  });
  const auto = (token) => `section-${prefix} ${prefix} ${token}`;
  return (
    <div className="bkco-address">
      {/* India is the only country we ship to */}
      <SelectInput name={`${prefix}.country`} label="Country/Region" value="IN" onChange={() => {}} autoComplete={auto('country')}>
        <option value="IN">India</option>
      </SelectInput>
      <div className="bkco-pair">
        <TextInput label="First name" autoComplete={auto('given-name')} {...field('firstName')} />
        <TextInput label="Last name" autoComplete={auto('family-name')} {...field('lastName')} />
      </div>
      <TextInput label="Address" autoComplete={auto('address-line1')} {...field('line1')} />
      {showLine2 || value.line2 ? (
        <TextInput label="Apartment, suite, etc. (optional)" autoComplete={auto('address-line2')} {...field('line2')} />
      ) : (
        <button type="button" className="bkco-toggle" onClick={() => setShowLine2(true)}>+ Add apartment, suite, etc.</button>
      )}
      <div className="bkco-pair">
        <TextInput label="City" autoComplete={auto('address-level2')} {...field('city')} />
        <SelectInput label="State" autoComplete={auto('address-level1')} {...field('state')}>
          {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </SelectInput>
      </div>
      <div className="bkco-pair">
        <TextInput label="PIN Code" inputMode="numeric" maxLength={7} autoComplete={auto('postal-code')} {...field('pincode')} />
        <TextInput label="Phone" type="tel" maxLength={16} autoComplete={auto('tel')} {...field('phone')} />
      </div>
    </div>
  );
}
