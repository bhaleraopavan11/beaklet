import { useState } from 'react';
import FormRow from '../../components/account/FormRow.jsx';
import { Notices, useServerForm } from '../../components/account/useServerForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';

/** Name, email and password. */
export default function Details() {
  const { user, refresh } = useAuth();
  const form = useServerForm();
  const [values, setValues] = useState({
    firstName: user.firstName || '', lastName: user.lastName || '', email: user.email,
    currentPassword: '', newPassword: '', again: '',
  });
  const set = (key) => (v) => setValues((x) => ({ ...x, [key]: v }));
  const row = (name) => ({ name, value: values[name], onChange: set(name), error: form.errors[name] });

  const onSubmit = (e) => {
    e.preventDefault();
    if (values.newPassword !== values.again) return form.fail({ again: 'The passwords do not match.' });
    const { again, currentPassword, newPassword, ...details } = values;
    return form.run(async () => {
      await api.saveDetails({ ...details, ...(currentPassword ? { currentPassword } : {}), ...(newPassword ? { newPassword } : {}) });
      await refresh();
      setValues((v) => ({ ...v, currentPassword: '', newPassword: '', again: '' }));
    }, 'Account details changed successfully.');
  };

  return (
    <div className="woocommerce-MyAccount-content">
      <Notices form={form} />
      <form className="woocommerce-EditAccountForm edit-account" ref={form.ref} onSubmit={onSubmit} noValidate>
        <div className="bkacc-pair">
          <FormRow label="First name" autoComplete="given-name" {...row('firstName')} />
          <FormRow label="Last name" autoComplete="family-name" {...row('lastName')} />
        </div>
        <FormRow label="Email address" type="email" required autoComplete="email" {...row('email')} />
        <fieldset>
          <legend>Password change</legend>
          <FormRow label="Current password (needed to change email or password)" type="password" autoComplete="current-password" {...row('currentPassword')} />
          <FormRow label="New password (leave blank to leave unchanged)" type="password" autoComplete="new-password" {...row('newPassword')} />
          <FormRow label="Confirm new password" type="password" autoComplete="new-password" {...row('again')} />
        </fieldset>
        <p className="form-row">
          <button type="submit" className="woocommerce-Button button" disabled={form.sending}>Save changes</button>
        </p>
      </form>
    </div>
  );
}
