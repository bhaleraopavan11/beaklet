// The small pieces every screen is built from.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

export const ToastContext = createContext(() => {});
/** toast('Saved') shows a short confirmation at the bottom of the screen. */
export const useToast = () => useContext(ToastContext);

export function PageHead({ title, back, children }) {
  useEffect(() => {
    document.title = `${title} | Beaklet shop admin`;
  }, [title]);
  return (
    <header className="bka-head">
      <div>
        {back && (
          <Link className="bka-back" to={back.to}>
            ← {back.label}
          </Link>
        )}
        <h1>{title}</h1>
      </div>
      {children && <div className="bka-head-actions">{children}</div>}
    </header>
  );
}

export function Button({ kind = 'plain', busy, busyLabel = 'Saving…', children, className = '', ...rest }) {
  return (
    <button type="button" {...rest} className={`bka-btn bka-btn-${kind} ${className}`} disabled={rest.disabled || busy}>
      {busy ? busyLabel : children}
    </button>
  );
}

export function Status({ map, value }) {
  const s = map[value] || { label: value || 'Unknown', tone: 'quiet' };
  return <span className={`bka-status bka-tone-${s.tone}`}>{s.label}</span>;
}

/** A labelled form control. `children` is a function so the control gets the matching ids. */
export function Field({ label, hint, error, children, className = '' }) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`bka-field ${error ? 'bka-field-bad' : ''} ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': described, 'aria-invalid': error ? true : undefined })}
      {hint && (
        <small id={`${id}-hint`} className="bka-hint">
          {hint}
        </small>
      )}
      {error && (
        <small id={`${id}-error`} className="bka-error-text">
          ⚠ {error}
        </small>
      )}
    </div>
  );
}

export function Check({ label, hint, checked, onChange }) {
  return (
    <label className="bka-check">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small className="bka-hint">{hint}</small>}
      </span>
    </label>
  );
}

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`bka-panel ${className}`}>
      {title && (
        <div className="bka-panel-head">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Loading({ rows = 5, what = 'Loading' }) {
  // Wait a moment before drawing the placeholder, so quick loads do not flash.
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="bka-skeleton" role="status" aria-label={what}>
      {show && Array.from({ length: rows }, (_, i) => <div key={i} />)}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const offline = error?.status === 0;
  const notFound = error?.status === 404;
  return (
    <div className="bka-empty" role="alert">
      <h2>{offline ? 'No connection' : notFound ? 'Not found' : 'This did not load'}</h2>
      <p>{notFound ? 'It may have been removed.' : error?.message}</p>
      {onRetry && !notFound && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Empty({ children, action }) {
  return (
    <div className="bka-empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Shows the right thing for loading, failed or loaded. */
export function Loaded({ state, rows, children }) {
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (!state.data) return <Loading rows={rows} />;
  return children(state.data);
}

/**
 * A table on a wide screen, a list of cards on a phone.
 * columns: [{ label, render(row), num }] - the first column is the one that names the row.
 */
export function Table({ label, columns, rows, rowKey }) {
  return (
    <table className="bka-table" aria-label={label}>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.label} scope="col" className={c.num ? 'bka-num' : ''}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((c, i) => (
              <td key={c.label} data-label={i ? c.label : undefined} className={c.num ? 'bka-num' : ''}>
                <div>{c.render(row)}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Pager({ page, pages, total, noun, onPage }) {
  return (
    <nav className="bka-pager" aria-label="Pages">
      <span>
        {total.toLocaleString('en-IN')} {noun}
        {pages > 1 && `, page ${page} of ${pages}`}
      </span>
      {pages > 1 && (
        <span className="bka-row">
          <Button disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <Button disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </span>
      )}
    </nav>
  );
}

/** A real modal dialog: keeps focus inside, closes with Esc, and returns focus afterwards. */
export function Dialog({ title, onClose, children, actions }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="bka-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      <div className="bka-dialog-actions">{actions}</div>
    </dialog>
  );
}

/** "Are you sure?" for things that cannot be taken back. */
export function Confirm({ title, children, action, danger = true, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={title}
      onClose={() => !busy && onClose()}
      actions={
        <>
          <Button onClick={onClose} disabled={busy}>
            Go back
          </Button>
          <Button kind={danger ? 'danger' : 'primary'} busy={busy} busyLabel="Working…" onClick={go}>
            {action}
          </Button>
        </>
      }
    >
      {children}
      {error && (
        <p className="bka-banner bka-banner-bad" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
