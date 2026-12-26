// The checkout's boxes with the label inside them, which moves up once the box has something in it.

/** `name` is the key used for errors ("shipping.city"), so the page can focus the first mistake. */
export function TextInput({ name, label, error, value, onChange, type = 'text', ...rest }) {
  const id = name.replace('.', '-');
  return (
    <div className={`bkco-input${error ? ' has-error' : ''}`}>
      <div className="bkco-float">
        <input
          id={id}
          name={name}
          type={type}
          placeholder=" "
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          {...rest}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      {error && <p className="bkco-err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

export function SelectInput({ name, label, error, value, onChange, children, ...rest }) {
  const id = name.replace('.', '-');
  return (
    <div className={`bkco-input bkco-input--select${error ? ' has-error' : ''}`}>
      <div className="bkco-float">
        <select
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          {...rest}
        >
          {children}
        </select>
        <label htmlFor={id}>{label}</label>
      </div>
      {error && <p className="bkco-err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="bkco-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
