import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import FormRow from '../../components/account/FormRow.jsx';
import { Notices, useServerForm } from '../../components/account/useServerForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';

/** Where the emailed link lands: choose a password, and you are signed in. */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const form = useServerForm();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [signInNeeded, setSignInNeeded] = useState(false);

  const onSubmit = (e) => {
    e.preventDefault();
    if (password.length < 8) return form.fail({ password: 'Please choose a password of at least 8 characters.' });
    if (password !== again) return form.fail({ again: 'The passwords do not match.' });
    return form.run(async () => {
      const result = await api.resetPassword(token, password);
      // Admins with two-step sign-in must still sign in with a code.
      if (result.signInRequired) return setSignInNeeded(true);
      await refresh();
      navigate('/my-account/', { replace: true, state: { notice: 'Your password has been saved.' } });
    });
  };

  if (signInNeeded) {
    return (
      <div className="woocommerce-message" role="status">
        Your password has been saved. <Link to="/my-account/">Sign in</Link> with your new password and authenticator code.
      </div>
    );
  }

  return (
    <>
      <Notices form={form} />
      {form.error && <p><Link to="/my-account/lost-password/">Send me a new link</Link></p>}
      <form className="woocommerce-ResetPassword lost_reset_password" ref={form.ref} onSubmit={onSubmit} noValidate>
        <p>Enter a new password below.</p>
        <FormRow name="password" type="password" className="form-row-first" label="New password" required autoComplete="new-password" value={password} onChange={setPassword} error={form.errors.password} />
        <FormRow name="again" type="password" className="form-row-first" label="Re-enter new password" required autoComplete="new-password" value={again} onChange={setAgain} error={form.errors.again} />
        <p className="woocommerce-form-row form-row">
          <button type="submit" className="woocommerce-Button button" disabled={form.sending}>Save</button>
        </p>
      </form>
    </>
  );
}
