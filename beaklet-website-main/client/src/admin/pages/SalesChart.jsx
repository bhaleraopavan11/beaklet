// Daily sales as bars, drawn with plain SVG. A sentence and a table give the same facts in words.
import { useEffect, useRef, useState } from 'react';
import { money, plural } from '../lib/format.js';

const HEIGHT = 200;
const LEFT = 56;
const BOTTOM = 24;
const TOP = 8;

// "2026-12-24" must not shift a day in other time zones, so it is read as local noon.
const day = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** A round number at or above the biggest day, for the top of the scale. */
function ceiling(paise) {
  const rupees = Math.max(1000, paise / 100);
  const step = 10 ** Math.floor(Math.log10(rupees));
  return [1, 2, 4, 5, 10].map((m) => m * step).find((v) => v >= rupees) * 100;
}

const short = (paise) => {
  const r = paise / 100;
  return r >= 100000 ? `₹${r / 100000}L` : r >= 1000 ? `₹${r / 1000}k` : `₹${r}`;
};

export default function SalesChart({ days }) {
  const box = useRef(null);
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState(null);

  // Draw at the real width so the labels stay the same size on a phone.
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const total = days.reduce((n, d) => n + (d.totalPaise || 0), 0);
  const orders = days.reduce((n, d) => n + (d.orders || 0), 0);
  const best = days.reduce((a, d) => (!a || d.totalPaise > a.totalPaise ? d : a), null);
  const max = ceiling(best?.totalPaise || 0);
  const plot = HEIGHT - BOTTOM - TOP;
  const slot = (width - LEFT) / Math.max(days.length, 1);
  const y = (v) => TOP + plot - (v / max) * plot;
  const summary = total
    ? `${money(total)} from ${plural(orders, 'order')} in the last ${days.length} days. Best day: ${day(best.date)}, ${money(best.totalPaise)}.`
    : `No sales in the last ${days.length || 30} days.`;
  const shown = active == null ? null : days[active];

  return (
    <div ref={box}>
      <p className="bka-muted" aria-live="polite">
        {shown ? `${day(shown.date)}: ${money(shown.totalPaise)} from ${plural(shown.orders || 0, 'order')}` : summary}
      </p>
      <svg className="bka-chart" width={width} height={HEIGHT} role="group" aria-label={summary} onMouseLeave={() => setActive(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={LEFT} x2={width} y1={y(max * f)} y2={y(max * f)} />
            <text x={LEFT - 8} y={y(max * f) + 4} textAnchor="end">
              {short(max * f)}
            </text>
          </g>
        ))}
        {days.map((d, i) => (
          <g key={d.date}>
            <rect
              className={`bka-bar ${active != null && active !== i ? 'bka-dim' : ''}`}
              x={LEFT + i * slot + 1}
              width={Math.max(2, slot - 3)}
              y={y(d.totalPaise || 0)}
              height={TOP + plot - y(d.totalPaise || 0)}
            />
            {/* A full-height target, so small days can still be pointed at. */}
            <rect className="bka-hit" x={LEFT + i * slot} width={slot} y={TOP} height={plot} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />
            {(days.length - 1 - i) % 7 === 0 && (
              <text x={Math.min(LEFT + i * slot + slot / 2, width - 22)} y={HEIGHT - 6} textAnchor="middle">
                {day(d.date)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <details className="bka-more">
        <summary>Show as a table</summary>
        <div className="bka-scroll" tabIndex={0} role="region" aria-label="Sales by day">
          <table className="bka-plain">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col" className="bka-num">
                  Orders
                </th>
                <th scope="col" className="bka-num">
                  Sales
                </th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <td>{day(d.date)}</td>
                  <td className="bka-num">{d.orders || 0}</td>
                  <td className="bka-num">{money(d.totalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
