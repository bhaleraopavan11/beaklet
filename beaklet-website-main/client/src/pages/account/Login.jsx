import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import FormRow from '../../components/account/FormRow.jsx';
import { Notices, useServerForm } from '../../components/account/useServerForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';

// Only ever send someone to a page on this site, never to an address from a link. Spaces, tabs, line
// breaks and backslashes are refused because browsers read them as something else.
const localPath = (v) => (v && /^\/(?![/\\])/.test(v) && !/[\s\\]/.test(v) ? v : '');

/** Login and Register side by side. */
export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const signIn = useServerForm();
  const signUp = useServerForm();
  const [values, setValues] = useState({ email: '', password: '', remember: false, code: '' });
  const [newEmail, setNewEmail] = useState('');
  const [askCode, setAskCode] = useState(false); // admins with two-step sign-in
  const set = (key) => (v) => setValues((x) => ({ ...x, [key]: v }));

  const onLogin = (e) => {
    e.preventDefault();
    const missing = {
      ...(values.email.trim() ? {} : { email: 'Please enter your email address.' }),
      ...(values.password ? {} : { password: 'Please enter your password.' }),
    };
    if (Object.keys(missing).length) return signIn.fail(missing);
    return signIn.run(async () => {
      try {
        await login(values.email.trim(), values.password, values.remember, values.code.trim());
      } catch (err) {
        if (err.fields?.code) setAskCode(true);
        throw err;
      }
      const next = localPath(params.get('redirect_to'));
      if (next) navigate(next);
    });
  };

  const onRegister = (e) => {
    e.preventDefault();
    if (!newEmail.trim()) return signUp.fail({ email: 'Please enter your email address.' });
    return signUp.run(async () => {
      await api.register(newEmail.trim());
      setNewEmail('');
    }, 'Please check your inbox. We have sent you an email with the next step.');
  };

  return (
    <div className="u-columns col2-set" id="customer_login">
      <div className="u-column1 col-1">
        <h2>Login</h2>
        <form className="woocommerce-form woocommerce-form-login login" ref={signIn.ref} onSubmit={onLogin} noValidate>
          <Notices form={signIn} />
          <FormRow name="email" label="Username or email address" required autoComplete="username" value={values.email} onChange={set('email')} error={signIn.errors.email} />
          <FormRow name="password" type="password" label="Password" required autoComplete="current-password" value={values.password} onChange={set('password')} error={signIn.errors.password} />
          {(askCode || signIn.errors.code) && (
            <FormRow name="code" label="Authenticator code or recovery code" required autoComplete="one-time-code" value={values.code} onChange={set('code')} error={signIn.errors.code} />
          )}
          <p className="form-row">
            <label className="woocommerce-form__label woocommerce-form__label-for-checkbox woocommerce-form-login__rememberme">
              <input type="checkbox" checked={values.remember} onChange={(e) => set('remember')(e.target.checked)} />
              <span>Remember me</span>
            </label>
            <button type="submit" className="woocommerce-button button woocommerce-form-login__submit" disabled={signIn.sending}>Log in</button>
          </p>
          <p className="woocommerce-LostPassword lost_password">
            <Link to="/my-account/lost-password/">Lost your password?</Link>
          </p>
        </form>
      </div>
      <div className="u-column2 col-2">
        <h2>Register</h2>
        <form className="woocommerce-form woocommerce-form-register register" ref={signUp.ref} onSubmit={onRegister} noValidate>
          <Notices form={signUp} />
          <FormRow name="email" id="reg_email" type="email" label="Email address" required autoComplete="email" value={newEmail} onChange={setNewEmail} error={signUp.errors.email} />
          <p>A link to set a new password will be sent to your email address.</p>
          <div className="woocommerce-privacy-policy-text">
            <p>
              Your personal data will be used to support your experience throughout this website, to manage access to your
              account, and for other purposes described in our <Link to="/privacy-policy/">privacy policy</Link>.
            </p>
          </div>
          <p className="woocommerce-form-row form-row">
            <button type="submit" className="woocommerce-button button woocommerce-form-register__submit" disabled={signUp.sending}>Register</button>
          </p>
        </form>
      </div>
    </div>
  );
}
