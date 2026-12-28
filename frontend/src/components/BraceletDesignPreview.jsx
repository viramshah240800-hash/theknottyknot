import BraceletChainArt from "./BraceletChainArt.jsx";
import { braceletChainSlots } from "../utils/braceletChain.js";

function defaultPosition(index) {
  return braceletChainSlots[index] || braceletChainSlots[braceletChainSlots.length - 1];
}

export default function BraceletDesignPreview({
  braceletStyle,
  charms,
  className = "",
}) {
  return (
    <div
      className={`bracelet-design-preview ${className}`.trim()}
      role="img"
      aria-label={`${braceletStyle.name} with ${charms.length} selected charms`}
    >
      <BraceletChainArt className="bracelet-design-preview-base" />
      {charms.map((charm, index) => {
        const fallback = defaultPosition(index);
        const position = braceletChainSlots.find(
          (slot) =>
            Math.abs(slot.x - charm.x) < 0.01 &&
            Math.abs(slot.y - charm.y) < 0.01,
        );
        const x = position ? charm.x : fallback.x;
        const y = position ? charm.y : fallback.y;

        return (
          <span
            className="bracelet-design-preview-charm"
            key={`${charm.id || charm._id || charm.name}-${index}`}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span className="bracelet-jump-ring" aria-hidden="true" />
            <img src={charm.image} alt="" />
          </span>
        );
      })}
    </div>
  );
}
