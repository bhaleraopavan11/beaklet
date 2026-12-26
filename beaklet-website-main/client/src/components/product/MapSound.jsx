import { useEffect, useState } from 'react';
import { playScene, setSoundOn, soundOn } from '../../hooks/sound.js';
import { isTouch } from '../../lib/format.js';

/**
 * The button in the corner of the map. It plays the scene of whichever spot is lit
 * (`zone`), and switches all the page's sound off and on.
 */
export default function MapSound({ zone, city }) {
  const [on, setOn] = useState(soundOn);
  const [touch] = useState(isTouch);

  // One scene at a time: the old one fades out when the lit spot changes or the page is left.
  useEffect(() => (zone && on ? playScene(zone) : undefined), [zone, on]);

  const toggle = () => {
    setSoundOn(!on);
    setOn(!on);
  };
  const label = !on ? 'Turn on sound' : touch ? `Tap a dot to hear the ${city}` : `Hover the map to hear the ${city}`;

  return (
    <button className={`bk-map__sound${on ? ' on' : ''}${on && zone ? ' playing' : ''}`} type="button" aria-pressed={on} onClick={toggle}>
      <span className="bk-map__eq" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="bk-map__label">{label}</span>
    </button>
  );
}
