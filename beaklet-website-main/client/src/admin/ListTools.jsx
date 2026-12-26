// The search box and filter chips that sit above a list.
export function Search({ label, value, onChange }) {
  return (
    <input className="bka-search" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} />
  );
}

export function Chips({ label, value, options, onChange }) {
  return (
    <div className="bka-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count > 0 && <span className="bka-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
