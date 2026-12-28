const chainCenter = { x: 400, y: 255 };
const chainRadius = { x: 270, y: 195 };
const chainLinkCount = 44;
const sampleCount = 2048;

const chainSamples = Array.from({ length: sampleCount + 1 }, (_value, index) => {
  const angle = (index / sampleCount) * Math.PI * 2;
  return {
    angle,
    x: chainCenter.x + chainRadius.x * Math.cos(angle),
    y: chainCenter.y + chainRadius.y * Math.sin(angle),
  };
});

const chainDistances = [0];
for (let index = 1; index < chainSamples.length; index += 1) {
  const previous = chainSamples[index - 1];
  const current = chainSamples[index];
  chainDistances.push(
    chainDistances[index - 1] +
      Math.hypot(current.x - previous.x, current.y - previous.y),
  );
}

const chainLength = chainDistances[chainDistances.length - 1];
const chainLinks = Array.from({ length: chainLinkCount }, (_value, index) => {
  const targetDistance = (index / chainLinkCount) * chainLength;
  let sampleIndex = 1;
  while (chainDistances[sampleIndex] < targetDistance) {
    sampleIndex += 1;
  }

  const previous = chainSamples[sampleIndex - 1];
  const current = chainSamples[sampleIndex];
  const segmentLength = chainDistances[sampleIndex] - chainDistances[sampleIndex - 1];
  const progress =
    (targetDistance - chainDistances[sampleIndex - 1]) / segmentLength;
  const angle = previous.angle + (current.angle - previous.angle) * progress;
  const x = previous.x + (current.x - previous.x) * progress;
  const y = previous.y + (current.y - previous.y) * progress;
  const tangentX = -chainRadius.x * Math.sin(angle);
  const tangentY = chainRadius.y * Math.cos(angle);

  return {
    x,
    y,
    rotation: (Math.atan2(tangentY, tangentX) * 180) / Math.PI,
  };
});

export default function BraceletChainArt({ className = "" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 800 600"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse
        cx={chainCenter.x}
        cy={chainCenter.y}
        rx={chainRadius.x}
        ry={chainRadius.y}
        fill="none"
        stroke="#b17b27"
        strokeWidth="3"
      />
      <g fill="#fffaf0" stroke="#a97320" strokeWidth="2.5">
        {chainLinks.map(({ x, y, rotation }, index) => (
          <ellipse
            key={index}
            cx={x}
            cy={y}
            rx="18"
            ry="7"
            transform={`rotate(${rotation} ${x} ${y})`}
          />
        ))}
      </g>
      <circle
        cx="400"
        cy="60"
        r="7"
        fill="#fffaf0"
        stroke="#a97320"
        strokeWidth="2.5"
      />
      <path
        d="M394 61v-7a6 6 0 0 1 12 0v7m-15 0h18v7h-18z"
        fill="#e6c36f"
        stroke="#a97320"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
