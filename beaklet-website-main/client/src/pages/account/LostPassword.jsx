import { useState } from 'react';
import FormRow from '../../components/account/FormRow.jsx';
import { Notices, useServerForm } from '../../components/account/useServerForm.jsx';
import { api } from '../../lib/api.js';

export default function LostPassword() {
  const form = useServerForm();
  const [email, setEmail] = useState('');

  const onSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return form.fail({ email: 'Please enter your email address.' });
    // the same words whether or not there is an account: never reveal who is a customer
    return form.run(() => api.forgotPassword(email.trim()), 'If there is an account for that address, a password reset email is on its way.');
  };

  return (
    <>
      <Notices form={form} />
      <form className="woocommerce-ResetPassword lost_reset_password" ref={form.ref} onSubmit={onSubmit} noValidate>
        <p>Lost your password? Please enter your username or email address. You will receive a link to create a new password via email.</p>
        <FormRow name="email" className="form-row-first" label="Username or email" required autoComplete="username" value={email} onChange={setEmail} error={form.errors.email} />
        <p className="woocommerce-form-row form-row">
          <button type="submit" className="woocommerce-Button button" disabled={form.sending}>Reset password</button>
        </p>
      </form>
    </>
  );
}
