import { useState } from 'react';

const Eye = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
  </svg>
);

/** A labelled box in WooCommerce's markup, with the server's error under it. Passwords get the "show" eye. */
export default function FormRow({ name, id = `acc-${name}`, label, type = 'text', required, error, value, onChange, className = 'form-row-wide', ...rest }) {
  const [visible, setVisible] = useState(false);
  const password = type === 'password';
  const input = (
    <input
      className="woocommerce-Input input-text"
      id={id}
      name={name}
      type={password && visible ? 'text' : type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-required={required || undefined}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error ? `${id}-err` : undefined}
      {...rest}
    />
  );
  return (
    <p className={`woocommerce-form-row form-row ${className}${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required && <>&nbsp;<span className="required" aria-hidden="true">*</span></>}
      </label>
      {password ? (
        <span className="password-input">
          {input}
          <button type="button" className="show-password-input" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
            <Eye />
          </button>
        </span>
      ) : input}
      {error && <span className="bkacc-err" id={`${id}-err`} role="alert">{error}</span>}
    </p>
  );
}
