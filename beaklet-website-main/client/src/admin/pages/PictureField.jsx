import { useId, useState } from 'react';
import { adminApi } from '../adminApi.js';
import { Button } from '../ui.jsx';
import { Thumb } from './Products.jsx';

/** One picture: preview, upload a new one, or take it off. */
export default function PictureField({ label, hint, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();

  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // so the same file can be picked again after an error
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError('That picture is bigger than 5 MB. Save a smaller copy and try again.');
    setBusy(true);
    setError('');
    try {
      const { url } = await adminApi.upload(file);
      onChange(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bka-picture">
      <Thumb key={value} src={value} />
      <div>
        <strong>{label}</strong>
        <small className="bka-hint">{hint}</small>
        <div className="bka-row">
          <label className="bka-btn bka-btn-plain" htmlFor={id}>
            {busy ? 'Uploading…' : value ? 'Replace picture' : 'Upload picture'}
          </label>
          <input id={id} className="bka-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={pick} aria-label={`${label}: choose a picture`} />
          {value && <Button onClick={() => onChange('')}>Remove</Button>}
        </div>
        {error && (
          <small className="bka-error-text" role="alert">
            ⚠ {error}
          </small>
        )}
      </div>
    </div>
  );
}
