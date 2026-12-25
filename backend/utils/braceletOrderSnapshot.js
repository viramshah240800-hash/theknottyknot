import braceletPricing from "./braceletPricing.js";

function defaultPosition(index) {
  const angle = ((index * 360) / 8 - 90) * (Math.PI / 180);
  return {
    x: 50 + 34 * Math.cos(angle),
    y: 50 + 32 * Math.sin(angle),
  };
}

export function createBraceletOrderSnapshot(
  style,
  charms,
  charmIds,
  charmPositions = [],
) {
  const charmById = new Map(
    charms.map((charm) => [charm._id.toString(), charm]),
  );
  const orderedCharms = charmIds.map((id, positionIndex) => {
    const charm = charmById.get(id);

    if (!charm) {
      throw new Error("Cannot snapshot an unavailable bracelet charm.");
    }

    const coordinates =
      charmPositions[positionIndex] || defaultPosition(positionIndex);
    return {
      id: charm._id,
      name: charm.name,
      image: charm.image,
      price:
        positionIndex < braceletPricing.includedCharms
          ? 0
          : braceletPricing.extraCharmPrice,
      position: positionIndex,
      x: coordinates.x,
      y: coordinates.y,
    };
  });
  const totalPrice =
    Math.round(
      (braceletPricing.basePrice +
        orderedCharms.reduce((total, charm) => total + charm.price, 0)) *
        100,
    ) / 100;

  return {
    braceletStyle: {
      id: style._id,
      name: style.name,
      image: style.image,
      basePrice: braceletPricing.basePrice,
    },
    charms: orderedCharms,
    totalPrice,
  };
}
