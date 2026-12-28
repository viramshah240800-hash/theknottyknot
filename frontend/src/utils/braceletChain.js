export const braceletChainSlots = Object.freeze([
  { index: 0, x: 18.82, y: 30.06 },
  { index: 1, x: 37.08, y: 12.47 },
  { index: 2, x: 62.92, y: 12.47 },
  { index: 3, x: 81.18, y: 30.06 },
  { index: 4, x: 81.18, y: 54.94 },
  { index: 5, x: 62.92, y: 72.53 },
  { index: 6, x: 37.08, y: 72.53 },
  { index: 7, x: 18.82, y: 54.94 },
]);

export function spreadBraceletCharms(charms) {
  if (charms.length === 0) {
    return charms;
  }

  const lastSlot = braceletChainSlots.length - 1;
  return charms.map((charm, index) => ({
    ...charm,
    slot:
      charms.length === 1
        ? Math.floor(lastSlot / 2)
        : Math.round((index * lastSlot) / (charms.length - 1)),
  }));
}

export function reorderBraceletCharms(charms, fromIndex, toIndex) {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= charms.length ||
    toIndex >= charms.length ||
    fromIndex === toIndex
  ) {
    return charms;
  }

  const ordered = [...charms].sort((left, right) => left.slot - right.slot);
  const occupiedSlots = ordered.map((charm) => charm.slot);
  const [movedCharm] = ordered.splice(fromIndex, 1);
  ordered.splice(toIndex, 0, movedCharm);

  return ordered.map((charm, index) => ({
    ...charm,
    slot: occupiedSlots[index],
  }));
}
