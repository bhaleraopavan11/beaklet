// Two-step sign-in: set it up with an authenticator app, replace recovery codes, or turn it off.
import { useState } from 'react';
import { adminApi } from '../adminApi.js';
import { useLoad } from '../lib/hooks.js';
import { Button, Field, Loaded, PageHead, Panel, useToast } from '../ui.jsx';

/** Shown once: the server keeps only hashes of these. */
function RecoveryCodes({ codes, onDone }) {
  return (
    <Panel title="Keep your recovery codes">
      <p>Each code works once if your phone is lost. They are shown only now: write them down or save them in a password manager.</p>
      <ul>
        {codes.map((c) => (
          <li key={c}>
            <code>{c}</code>
          </li>
        ))}
      </ul>
      <Button kind="primary" onClick={onDone}>
        I have saved them
      </Button>
    </Panel>
  );
}

/** A small form that sends password and/or code and shows the server's message. */
function Confirmed({ title, hint, button, kind = 'plain', fields, onSubmit }) {
  const [values, setValues] = useState({ password: '', code: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors({ ...err.fields, form: Object.keys(err.fields || {}).length ? '' : err.message });
    } finally {
      setBusy(false);
    }
  };
  const input = (name, props) => (
    <input {...props} name={name} required value={values[name]} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
  );

  return (
    <Panel title={title}>
      {hint && <p>{hint}</p>}
      <form onSubmit={submit} noValidate>
        {fields.includes('password') && (
          <Field label="Your password" error={errors.password}>
            {(p) => input('password', { ...p, type: 'password', autoComplete: 'current-password' })}
          </Field>
        )}
        {fields.includes('code') && (
          <Field label="Code from your authenticator app" error={errors.code}>
            {(p) => input('code', { ...p, autoComplete: 'one-time-code', inputMode: 'numeric' })}
          </Field>
        )}
        {errors.form && (
          <p className="bka-error-text" role="alert">
            {errors.form}
          </p>
        )}
        <Button type="submit" kind={kind} busy={busy} busyLabel="Working…">
          {button}
        </Button>
      </form>
    </Panel>
  );
}

export default function Security() {
  const state = useLoad(() => adminApi.security());
  const [setup, setSetup] = useState(null); // { secret, otpauthUrl } while pairing the phone
  const [codes, setCodes] = useState(null);
  const toast = useToast();

  const done = () => {
    setCodes(null);
    setSetup(null);
    state.reload();
  };

  return (
    <>
      <PageHead title="Security" />
      <Loaded state={state}>
        {(s) => {
          if (codes) return <RecoveryCodes codes={codes} onDone={done} />;
          if (!s.enabled && setup) {
            return (
              <>
                <Panel title="1. Add Beaklet to your authenticator app">
                  <p>Use Google Authenticator, Microsoft Authenticator, 1Password or a similar app.</p>
                  <p>
                    <a href={setup.otpauthUrl}>Open in an authenticator app on this device</a>, or choose “enter a key” in the app and type:
                  </p>
                  <p>
                    <code>{setup.secret.match(/.{1,4}/g).join(' ')}</code>
                  </p>
                </Panel>
                <Confirmed
                  title="2. Type the 6-digit code"
                  button="Turn on two-step sign-in"
                  kind="primary"
                  fields={['code']}
                  onSubmit={async ({ code }) => setCodes((await adminApi.mfa('enable', { code })).recoveryCodes)}
                />
              </>
            );
          }
          if (!s.enabled) {
            return (
              <>
                <p>
                  Two-step sign-in asks for a code from your phone as well as your password, so a stolen password is not enough.
                  {s.required && ' This shop requires it for admins.'}
                </p>
                {!s.available && <p className="bka-banner bka-banner-bad">Ask your developer to set MFA_SECRET_KEY on the server first.</p>}
                {s.available && (
                  <Confirmed
                    title="Set up two-step sign-in"
                    button="Start"
                    kind="primary"
                    fields={['password']}
                    onSubmit={async ({ password }) => setSetup(await adminApi.mfa('setup', { password }))}
                  />
                )}
              </>
            );
          }
          return (
            <>
              <p>
                Two-step sign-in is <strong>on</strong>. Recovery codes left: <strong>{s.recoveryCodesLeft}</strong>.
              </p>
              <Confirmed
                title="Make new recovery codes"
                hint="The old codes stop working."
                button="Make new codes"
                fields={['password', 'code']}
                onSubmit={async (v) => setCodes((await adminApi.mfa('recovery-codes', v)).recoveryCodes)}
              />
              {!s.required && (
                <Confirmed
                  title="Turn off two-step sign-in"
                  hint="Needed before moving to a new phone."
                  button="Turn off"
                  fields={['password', 'code']}
                  onSubmit={async (v) => {
                    await adminApi.mfa('disable', v);
                    toast('Two-step sign-in is off');
                    state.reload();
                  }}
                />
              )}
            </>
          );
        }}
      </Loaded>
    </>
  );
}
