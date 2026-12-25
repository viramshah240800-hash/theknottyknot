function defaultPosition(index) {
  const angle = ((index * 360) / 8 - 90) * (Math.PI / 180);
  return {
    x: 50 + 34 * Math.cos(angle),
    y: 50 + 32 * Math.sin(angle),
  };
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
      <img
        className="bracelet-design-preview-base"
        src={braceletStyle.image}
        alt=""
      />
      {charms.map((charm, index) => {
        const fallback = defaultPosition(index);
        const x = Number.isFinite(charm.x) ? charm.x : fallback.x;
        const y = Number.isFinite(charm.y) ? charm.y : fallback.y;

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
