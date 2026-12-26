import { useEffect, useState } from 'react';
import { adminApi } from './adminApi.js';
import { Button, Field } from './ui.jsx';

export default function SignIn({ user, onUser, onSignOut }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [askCode, setAskCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Sign in | Beaklet shop admin';
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await adminApi.login(email, password, code.trim());
      onUser(data.user);
    } catch (err) {
      if (err.fields?.code) setAskCode(true);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="bka-signin">
      <div className="bka-signin-box">
        {user ? (
          <>
            <h1>No access</h1>
            <p>
              <strong>{user.email}</strong> is a customer account. It cannot open the shop admin.
            </p>
            <div className="bka-row">
              <Button kind="primary" onClick={onSignOut}>
                Use another account
              </Button>
              <a className="bka-btn bka-btn-plain" href="/">
                Go to the shop
              </a>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <h1>Sign in to Beaklet shop admin</h1>
            {error && (
              <p className="bka-banner bka-banner-bad" role="alert">
                {error}
              </p>
            )}
            <Field label="Email">
              {(p) => <input {...p} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            <Field label="Password">
              {(p) => (
                <input {...p} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              )}
            </Field>
            {askCode && (
              <Field label="Authenticator code or recovery code">
                {(p) => <input {...p} autoComplete="one-time-code" required autoFocus value={code} onChange={(e) => setCode(e.target.value)} />}
              </Field>
            )}
            <Button type="submit" kind="primary" busy={busy} busyLabel="Signing in…">
              Sign in
            </Button>
            <p className="bka-hint">For safety you are signed out after 12 hours.</p>
            <a href="/">Back to the shop</a>
          </form>
        )}
      </div>
    </main>
  );
}
