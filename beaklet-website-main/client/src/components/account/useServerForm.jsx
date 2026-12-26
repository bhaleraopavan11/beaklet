import { useRef, useState } from 'react';

/**
 * Sending state for the account forms: blocks a second click, shows the server's message and
 * per-field errors, and moves the cursor to the first field with a problem.
 */
export function useServerForm() {
  const ref = useRef(null);
  const busy = useRef(false);
  const [state, setState] = useState({ sending: false, errors: {}, error: '', done: '' });

  const fail = (errors, error = '') => {
    setState({ sending: false, errors, error, done: '' });
    requestAnimationFrame(() => {
      const first = [...(ref.current?.elements || [])].find((el) => errors[el.name]);
      first?.focus();
    });
  };

  async function run(task, done = '') {
    if (busy.current) return;
    busy.current = true;
    setState({ sending: true, errors: {}, error: '', done: '' });
    try {
      await task();
      setState({ sending: false, errors: {}, error: '', done });
    } catch (e) {
      const errors = e.fields || {};
      // a message that already sits under a field is not repeated at the top
      fail(errors, Object.values(errors).includes(e.message) ? '' : e.message);
    } finally {
      busy.current = false;
    }
  }

  return { ref, run, fail, ...state };
}

/** Success and failure messages above a form, in WooCommerce's classes. */
export function Notices({ form }) {
  return (
    <>
      {form.done && <div className="woocommerce-message" role="status">{form.done}</div>}
      {form.error && <div className="woocommerce-error" role="alert">{form.error}</div>}
    </>
  );
}
