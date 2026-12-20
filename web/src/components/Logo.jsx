// A glossy glass water drop, part filled, for the site's logo.
export default function Logo({ className = 'brand-mark' }) {
  const drop = 'M32 4C32 4 10 28.5 10 42a22 22 0 0 0 44 0C54 28.5 32 4 32 4Z';
  return (
    <svg className={className} viewBox="0 0 64 68" aria-hidden="true">
      <defs>
        <radialGradient id="logo-glass" cx="38%" cy="40%" r="70%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#cfe3f8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#6f9fdc" />
        </radialGradient>
        <linearGradient id="logo-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8ecd4" />
          <stop offset="0.4" stopColor="#3f94d6" />
          <stop offset="1" stopColor="#0f2a63" />
        </linearGradient>
        <linearGradient id="logo-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#2c5aa6" />
        </linearGradient>
        <clipPath id="logo-clip"><path d={drop} /></clipPath>
      </defs>
      <path d={drop} fill="url(#logo-glass)" />
      <g clipPath="url(#logo-clip)">
        <path d="M6 35 C16 30 24 40 32 35 S48 30 58 35 V70 H6 Z" fill="url(#logo-water)" />
        <path d="M6 35 C16 30 24 40 32 35 S48 30 58 35" fill="none" stroke="#e6fbf3" strokeWidth="1.6" />
        <circle cx="25" cy="52" r="1.8" fill="#fff" fillOpacity="0.6" />
        <circle cx="38" cy="57" r="1.2" fill="#fff" fillOpacity="0.5" />
        <path d="M46 30 C52 38 54 46 50 56" fill="none" stroke="#13306a" strokeOpacity="0.18" strokeWidth="5" strokeLinecap="round" />
      </g>
      <path d={drop} fill="none" stroke="url(#logo-rim)" strokeWidth="2" />
      <path d="M19 31 C21 25 25 19 28.5 15" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" opacity="0.95" />
      <ellipse cx="18.5" cy="38" rx="2.2" ry="3.4" fill="#fff" opacity="0.85" />
    </svg>
  );
}
