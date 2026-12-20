// The hero is the reservoir: a glass tank the width of the page that fills
// with water to today's level. Full level sits near the top edge, the dead
// level near the bottom, so the height of the water reads as the height of the lake.
import { feet, whole } from '../format.js';

const TOP = 12;          // % of the tank kept above full level for its label
const DEAD_SHARE = 0.2;  // dead storage takes this share of the scale
const STEPS = [5, 10, 20, 25, 50, 100];

function niceStep(span) {
  return STEPS.find((s) => span / s <= 9) ?? 100;
}

// Bubbles drifting in the water: [x %, depth 0-1, size px, navy?, delay s]
const ORBS = [
  [6, 0.3, 20, false, 0], [21, 0.72, 13, false, 1.4], [33, 0.45, 26, true, 0.7],
  [49, 0.82, 11, false, 2.1], [63, 0.38, 17, false, 0.3], [91, 0.62, 23, true, 1.8],
];

export default function HeroTank({ station: s, tide, children }) {
  const { level_ft: level, dead_level_ft: dead, max_level_ft: max } = s;
  const floor = dead - (DEAD_SHARE / (1 - DEAD_SHARE)) * (max - dead);
  const frac = (v) => Math.min(1, Math.max(0, (v - floor) / (max - floor)));
  const y = (v) => TOP + (1 - frac(v)) * (100 - TOP);   // % from the top of the tank

  const surface = level != null ? y(level) : 100;
  const deadTop = y(dead);
  const usable = level != null ? Math.round(((level - dead) / (max - dead)) * 100) : null;
  const step = niceStep(max - floor);
  const ticks = [];
  for (let v = Math.ceil((floor + 1) / step) * step; v < max - step / 3; v += step) ticks.push(v);
  const clear = deadTop - surface; // % depth of usable water

  return (
    <div className="hero">
    <div className="tank-plate">{children}</div>
    <section className="tank" aria-label={`${s.name} water level ${feet(level)} ft, ${usable}% of usable height`}>
      <svg className="tank-rings" viewBox="0 0 1000 1000" aria-hidden="true">
        <circle cx="500" cy="500" r="210" />
        <circle cx="500" cy="500" r="300" className="dash" />
        <circle cx="500" cy="500" r="400" />
        <circle cx="500" cy="500" r="495" className="faint" />
      </svg>

      <div className="tank-full" style={{ top: `${TOP}%` }}>
        <span>Full, {whole(max)} ft</span>
      </div>

      {tide && (
        <div className="tank-tide" style={{ top: `${y(tide.level)}%` }}>
          <span>{tide.label}, {feet(tide.level)} ft</span>
        </div>
      )}

      <div className="tank-water" style={{ top: `${surface}%` }}>
        <div className="tank-sheen" aria-hidden="true" />
        {clear > 6 && ORBS.map(([x, d, size, navy, delay]) => (
          <span key={x} className={`tank-orb${navy ? ' navy' : ''}`} aria-hidden="true"
            style={{ left: `${x}%`, top: `calc(${(d * clear * 100) / (100 - surface)}% + 18px)`, width: size, height: size, animationDelay: `${delay}s` }} />
        ))}
        <svg className="tank-wave w1" viewBox="0 0 2880 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 30 C240 6 480 54 720 30 S1200 6 1440 30 S1920 54 2160 30 S2640 6 2880 30 V60 H0 Z" />
        </svg>
        <svg className="tank-wave w2" viewBox="0 0 2880 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 30 C360 50 720 10 1080 30 S1800 50 2160 30 S2520 10 2880 30 V60 H0 Z" />
        </svg>
        <span className="tank-today">Today, {feet(level)} ft</span>
      </div>

      <div className="tank-dead" style={{ top: `${deadTop}%` }}>
        <span>Below {whole(dead)} ft is dead storage: it can't be released for irrigation or power</span>
      </div>

      <div className="tank-scale" aria-hidden="true">
        {ticks.map((v) => (
          <span key={v} style={{ top: `${y(v)}%` }}>{whole(v)}</span>
        ))}
      </div>

      {usable != null && (
        <div className="tank-bubble" style={{ '--surface': `${surface}%` }}>
          <i className="hl" aria-hidden="true" /><i className="hl2" aria-hidden="true" />
          <div>
            <b>{usable}%</b>
            <span className="pill-navy">of usable height</span>
          </div>
        </div>
      )}
      <span className="tank-orb navy float-a" aria-hidden="true" style={{ '--surface': `${surface}%` }} />
      <span className="tank-orb float-b" aria-hidden="true" style={{ '--surface': `${surface}%` }} />

      <div className="tank-glass" aria-hidden="true" />
    </section>
    </div>
  );
}
