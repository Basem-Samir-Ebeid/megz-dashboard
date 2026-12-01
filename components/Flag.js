// أعلام SVG مرسومة يدويًا (ويندوز مش بيعرض إيموجي الأعلام)
const W = 20, H = 15;
const Svg = ({ children }) => (
  <svg className="flag-svg" viewBox="0 0 20 15" width={W} height={H} aria-hidden="true">
    <clipPath id="flg-clip"><rect width="20" height="15" rx="3" /></clipPath>
    <g clipPath="url(#flg-clip)">{children}</g>
  </svg>
);
const Star = ({ cx, cy, r, fill }) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.42;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return <polygon points={pts.join(' ')} fill={fill} />;
};
export default function Flag({ id }) {
  switch (id) {
    case 'eg':
      return (
        <Svg>
          <rect width="20" height="5" fill="#ce1126" />
          <rect y="5" width="20" height="5" fill="#fff" />
          <rect y="10" width="20" height="5" fill="#000" />
          <path d="M10 6.2c.5 0 .8.3.8.7l.5.2c.3.1.4.4.3.7l-.3 1c-.1.3-.5.5-1.3.5s-1.2-.2-1.3-.5l-.3-1c-.1-.3 0-.6.3-.7l.5-.2c0-.4.3-.7.8-.7z" fill="#c09300" />
        </Svg>
      );
    case 'us':
      return (
        <Svg>
          <rect width="20" height="15" fill="#b31942" />
          {Array.from({ length: 6 }, (_, i) => <rect key={i} y={(i * 2 + 1) * (15 / 13)} width="20" height={15 / 13} fill="#fff" />)}
          <rect width="9" height={15 * 7 / 13} fill="#0a3161" />
          {Array.from({ length: 4 }, (_, r) => Array.from({ length: 5 }, (_, c) => <circle key={`${r}-${c}`} cx={1.1 + c * 1.7 + (r % 2) * 0.85} cy={1 + r * 1.55} r="0.42" fill="#fff" />))}
        </Svg>
      );
    case 'fr':
      return (
        <Svg>
          <rect width="7" height="15" fill="#0055a4" />
          <rect x="7" width="7" height="15" fill="#fff" />
          <rect x="13" width="7" height="15" fill="#ef4135" />
        </Svg>
      );
    case 'es':
      return (
        <Svg>
          <rect width="20" height="15" fill="#aa151b" />
          <rect y="3.75" width="20" height="7.5" fill="#f1bf00" />
        </Svg>
      );
    case 'tr':
      return (
        <Svg>
          <rect width="20" height="15" fill="#e30a17" />
          <circle cx="8" cy="7.5" r="3.4" fill="#fff" />
          <circle cx="8.9" cy="7.5" r="2.8" fill="#e30a17" />
          <Star cx={12.4} cy={7.5} r={1.7} fill="#fff" />
        </Svg>
      );
    case 'it':
      return (
        <Svg>
          <rect width="7" height="15" fill="#009246" />
          <rect x="7" width="7" height="15" fill="#fff" />
          <rect x="13" width="7" height="15" fill="#ce2b37" />
        </Svg>
      );
    default:
      return null;
  }
}
