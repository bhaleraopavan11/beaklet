import { useShop } from '../../context/ShopContext.jsx';

/** "Gift box 1" above its pens, with the box's note and the way to remove all of it. */
export default function BoxHeading({ box, lines }) {
  const { removeBox } = useShop();
  const note = lines.find((l) => l.giftNote)?.giftNote;
  return (
    <div className="bkco-box">
      <strong>Gift box {box}</strong>
      <button type="button" aria-label={`Remove gift box ${box}`} onClick={() => removeBox(lines[0])}>Remove box</button>
      {note && <span>Note: {note}</span>}
    </div>
  );
}
