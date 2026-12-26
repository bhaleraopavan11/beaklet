// Gift box bookkeeping for the builder, the cart and the admin screen.
// The server checks the same rule again (server/src/lib/pricing.js).

export const BOX_MIN = 2;
export const BOX_MAX = 6;

// Only has to tell the boxes in one cart apart. (crypto.randomUUID is missing on plain http.)
export const newBoxId = () => Math.random().toString(36).slice(2, 10);

/** Which box a line is in, or null for a single pen. Carts saved before boxIds count as one box. */
export const boxOf = (line) => (line.inGiftBox ? line.boxId || '' : null);

/** For each line: its box as 1, 2, 3 … in the order the boxes appear, or 0 if it is not in one. */
export function boxNumbers(lines) {
  const ids = [...new Set(lines.map(boxOf).filter((id) => id !== null))];
  return lines.map((l) => ids.indexOf(boxOf(l)) + 1);
}

/** The cart as it is shown: the pens of a box together, every other line on its own (box 0). */
export function groupLines(lines) {
  const numbers = boxNumbers(lines);
  const groups = [];
  lines.forEach((line, i) => {
    const box = numbers[i];
    const group = box && groups.find((g) => g.box === box);
    if (group) group.lines.push(line);
    else groups.push({ box, lines: [line] });
  });
  return groups;
}

/**
 * Take lines out of the cart without leaving a box that cannot be ordered: a box left with too few
 * pens goes too (lostBox), otherwise its note moves to a pen that stays.
 */
export function removeLines(items, isGone) {
  const gone = items.filter(isGone);
  let kept = items.filter((i) => !isGone(i));
  let lostBox = false;
  new Set(gone.map(boxOf).filter((id) => id !== null)).forEach((id) => {
    const rest = kept.filter((i) => boxOf(i) === id);
    if (rest.reduce((n, i) => n + i.quantity, 0) < BOX_MIN) {
      kept = kept.filter((i) => boxOf(i) !== id);
      lostBox = lostBox || rest.length > 0;
      return;
    }
    const note = gone.find((i) => boxOf(i) === id && i.giftNote)?.giftNote;
    if (note && !rest.some((i) => i.giftNote)) kept = kept.map((i) => (i === rest[0] ? { ...i, giftNote: note } : i));
  });
  return { items: kept, lostBox };
}
