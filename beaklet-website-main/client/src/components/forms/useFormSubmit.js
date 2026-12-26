import { useRef, useState } from 'react';

// Shared by the contact form and the return request form: sending state,
// success text, the server's failure message and per-field errors.
export function useFormSubmit(send, successText) {
  const [state, setState] = useState({ status: 'idle', message: '', fields: {} }); // idle | sending | done | error

  const busy = useRef(false); // a ref, so a double click cannot send twice before React redraws

  /** `form` (the <form> element) lets us move the cursor to the first field the server rejected. */
  async function submit(payload, onSuccess, form) {
    if (busy.current) return;
    busy.current = true;
    setState({ status: 'sending', message: '', fields: {} });
    try {
      await send(payload);
      setState({ status: 'done', message: successText, fields: {} });
      if (onSuccess) onSuccess();
    } catch (err) {
      setState({
        status: 'error',
        message: `${err.message} You can also write to official@beaklet.com.`,
        fields: err.fields || {},
      });
      requestAnimationFrame(() => form?.querySelector('[aria-invalid="true"]')?.focus());
    }
    busy.current = false;
  }

  return { ...state, sending: state.status === 'sending', submit };
}

// Bots fill this field, people never see it. The server drops those messages quietly.
export const honeypotStyle = {
  position: 'absolute',
  left: '-10000px',
  top: 'auto',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
};
