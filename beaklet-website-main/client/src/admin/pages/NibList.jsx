import { Button } from '../ui.jsx';

export default function NibList({ nibs, onChange, error }) {
  const edit = (i, key, value) => onChange(nibs.map((n, at) => (at === i ? { ...n, [key]: value } : n)));
  return (
    <>
      {!nibs.length && <p className="bka-muted">No nib choice. Customers buy it as it is.</p>}
      {nibs.map((n, i) => (
        <div className="bka-nib" key={i}>
          <label>
            <span>Code</span>
            <input value={n.code} maxLength={8} onChange={(e) => edit(i, 'code', e.target.value)} placeholder="EF" />
          </label>
          <label>
            <span>Name</span>
            <input value={n.label} maxLength={40} onChange={(e) => edit(i, 'label', e.target.value)} placeholder="Extra fine" />
          </label>
          <Button onClick={() => onChange(nibs.filter((_, at) => at !== i))} aria-label={`Remove nib ${n.label || i + 1}`}>
            Remove
          </Button>
        </div>
      ))}
      {error && <p className="bka-error-text">⚠ {error}</p>}
      <Button onClick={() => onChange([...nibs, { code: '', label: '' }])}>Add a nib</Button>
    </>
  );
}
