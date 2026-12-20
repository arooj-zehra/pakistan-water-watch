import { feet, whole } from '../format.js';

// A glass cylinder holding the reservoir at its real level, on a scale from below the dead
// level up to the full level. Water below the dead level can't be released, so it is hatched.
const TOP = 84;      // y of the full level
const BOTTOM = 486;  // y of the tube's floor
const LEFT = 145;
const W = 150;
const RY = 16;

function scale(dead, max) {
  const base = dead - (max - dead) * 0.22;
  return (v) => BOTTOM - ((Math.min(Math.max(v, base), max) - base) / (max - base)) * (BOTTOM - TOP);
}

export default function GlassReservoir({ id, level, dead, max }) {
  if (level == null || dead == null || max == null) return null;
  const y = scale(dead, max);
  const yl = y(level);
  const yd = y(dead);
  const right = LEFT + W;
  const cx = LEFT + W / 2;
  const g = (n) => `${id}-${n}`;
  const minor = [];
  const step = (max - dead) > 160 ? 25 : 20;
  for (let v = Math.ceil(dead / step) * step; v < max; v += step) minor.push(v);

  return (
    <svg viewBox="0 0 440 560" role="img" aria-label={`Glass gauge: ${feet(level)} ft, between the dead level of ${whole(dead)} ft and the full level of ${whole(max)} ft`}>
      <defs>
        <radialGradient id={g('halo')} cx="50%" cy="45%" r="50%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8ecd4" />
          <stop offset="0.35" stopColor="#5fb3dd" />
          <stop offset="1" stopColor="#1f4fa6" />
        </linearGradient>
        <linearGradient id={g('waterSide')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0e2d6b" stopOpacity="0.35" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#0e2d6b" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={g('glass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.18" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={g('shine')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <pattern id={g('hatch')} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.2" />
        </pattern>
        <filter id={g('soft')} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        <clipPath id={g('tube')}>
          <path d={`M${LEFT} ${TOP - 14} V${BOTTOM} A${W / 2} ${RY} 0 0 0 ${right} ${BOTTOM} V${TOP - 14} Z`} />
        </clipPath>
      </defs>

      {/* faint halo and ring, as in a scanner */}
      <circle cx="220" cy="290" r="214" fill={`url(#${g('halo')})`} />
      <circle cx="220" cy="290" r="214" fill="none" stroke="#fff" strokeWidth="1.5" />
      <circle cx="220" cy="290" r="186" fill="none" stroke="#c9d5e6" strokeOpacity="0.5" strokeDasharray="2 6" />

      {/* shadow */}
      <ellipse cx={cx} cy={BOTTOM + 22} rx="92" ry="11" fill="#13306a" opacity="0.22" filter={`url(#${g('soft')})`} />

      {/* back wall of the glass */}
      <path d={`M${LEFT} ${TOP - 14} V${BOTTOM} A${W / 2} ${RY} 0 0 0 ${right} ${BOTTOM} V${TOP - 14}`}
        fill="#dfeaf7" fillOpacity="0.35" />
      <ellipse cx={cx} cy={TOP - 14} rx={W / 2} ry={RY} fill="#fff" fillOpacity="0.25" />

      <g clipPath={`url(#${g('tube')})`}>
        {/* water */}
        <rect x={LEFT} y={yl} width={W} height={BOTTOM - yl + RY} fill={`url(#${g('water')})`} />
        <rect x={LEFT} y={yl} width={W} height={BOTTOM - yl + RY} fill={`url(#${g('waterSide')})`} />
        {/* dead storage */}
        <rect x={LEFT} y={yd} width={W} height={BOTTOM - yd + RY} fill="#0e1f3d" fillOpacity="0.32" />
        <rect x={LEFT} y={yd} width={W} height={BOTTOM - yd + RY} fill={`url(#${g('hatch')})`} />
        {/* bubbles */}
        {[[0.28, 0.35, 3], [0.62, 0.55, 2.2], [0.44, 0.72, 2.6], [0.75, 0.3, 1.8]].map(([fx, fy, r], i) => (
          <circle key={i} cx={LEFT + W * fx} cy={yl + (yd - yl) * fy} r={r} fill="#fff" fillOpacity="0.55" />
        ))}
        {/* minor ticks on the glass */}
        {minor.map((v) => (
          <line key={v} x1={right - 16} x2={right - 4} y1={y(v)} y2={y(v)} stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" />
        ))}
      </g>
      {/* water surface */}
      <ellipse cx={cx} cy={yl} rx={W / 2 - 0.5} ry={RY - 1} fill="#c8f3e4" fillOpacity="0.85" stroke="#fff" strokeWidth="1.5" />
      <ellipse cx={cx - 14} cy={yl - 3} rx={W / 4} ry={4} fill="#fff" fillOpacity="0.55" />

      {/* front glass, highlights and rim */}
      <path d={`M${LEFT} ${TOP - 14} V${BOTTOM} A${W / 2} ${RY} 0 0 0 ${right} ${BOTTOM} V${TOP - 14}`}
        fill={`url(#${g('glass')})`} stroke="#fff" strokeWidth="2" />
      <path d={`M${LEFT} ${TOP - 14} V${BOTTOM} A${W / 2} ${RY} 0 0 0 ${right} ${BOTTOM} V${TOP - 14}`} fill="none" stroke="#b9c8dc" strokeOpacity="0.6" strokeWidth="1" transform="translate(0.8 0)" />
      <rect x={LEFT + 12} y={TOP} width="16" height={BOTTOM - TOP - 6} rx="8" fill={`url(#${g('shine')})`} opacity="0.85" />
      <rect x={right - 26} y={TOP + 10} width="6" height={BOTTOM - TOP - 30} rx="3" fill="#fff" opacity="0.5" />
      <ellipse cx={cx} cy={TOP - 14} rx={W / 2} ry={RY} fill="none" stroke="#fff" strokeWidth="2.5" />
      <ellipse cx={cx} cy={TOP - 14} rx={W / 2 - 7} ry={RY - 4} fill="none" stroke="#fff" strokeOpacity="0.6" />

      {/* labels: full and dead on the right, today's level on the left */}
      <g fontFamily="Manrope, system-ui, sans-serif" fontSize="15" fill="#0e1f3d">
        <line x1={right + 4} x2={right + 22} y1={TOP} y2={TOP} stroke="#56657f" strokeWidth="1.2" />
        <text x={right + 28} y={TOP - 4} fontWeight="700">{whole(max)} ft</text>
        <text x={right + 28} y={TOP + 14} fill="#56657f" fontSize="13">full level</text>

        <line x1={right + 4} x2={right + 22} y1={yd} y2={yd} stroke="#56657f" strokeWidth="1.2" />
        <text x={right + 28} y={yd - 4} fontWeight="700">{whole(dead)} ft</text>
        <text x={right + 28} y={yd + 14} fill="#56657f" fontSize="13">dead level</text>

        <line x1={LEFT - 24} x2={cx} y1={yl} y2={yl} stroke="#13306a" strokeWidth="1.6" strokeDasharray="4 3" />
        <circle cx={LEFT - 24} cy={yl} r="4" fill="#13306a" />
        <text x={LEFT - 32} y={yl - 4} textAnchor="end" fontWeight="700" fontSize="16">{feet(level)} ft</text>
        <text x={LEFT - 32} y={yl + 14} textAnchor="end" fill="#56657f" fontSize="13">today</text>
      </g>
    </svg>
  );
}

// Small version for the dam switcher
export function MiniTube({ id, level, dead, max }) {
  const base = dead - (max - dead) * 0.22;
  const f = Math.min(Math.max((level - base) / (max - base), 0), 1);
  const fd = (dead - base) / (max - base);
  const H = 52;
  const g = `mini-${id}`;
  return (
    <svg viewBox="0 0 40 70" width="34" height="60" aria-hidden="true" style={{ display: 'block', margin: '2px auto 6px' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8ecd4" /><stop offset="0.4" stopColor="#5fb3dd" /><stop offset="1" stopColor="#1f4fa6" />
        </linearGradient>
      </defs>
      <rect x="8" y="6" width="24" height={H + 6} rx="11" fill="#e6eef8" fillOpacity="0.7" stroke="#b9c8dc" strokeWidth="1.2" />
      <rect x="10" y={6 + 3 + H * (1 - f)} width="20" height={H * f} rx="9" fill={`url(#${g})`} />
      <rect x="10" y={6 + 3 + H * (1 - fd)} width="20" height={H * fd} rx="9" fill="#0e1f3d" fillOpacity="0.28" />
      <rect x="12" y="10" width="4" height={H - 4} rx="2" fill="#fff" fillOpacity="0.7" />
    </svg>
  );
}
