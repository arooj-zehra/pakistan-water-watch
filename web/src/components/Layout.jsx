import { NavLink, Link } from 'react-router-dom';
import { useData } from '../data.js';
import { day, stamp } from '../format.js';
import Logo from './Logo.jsx';

const PAGES = [
  ['/', 'Today'],
  ['/history', 'History'],
  ['/forecast', 'Forecast'],
  ['/accuracy', 'Accuracy'],
  ['/data', 'Data'],
  ['/about', 'About'],
];
const FRESH_DAYS = 5;

export default function Layout({ children }) {
  const { data } = useData('latest');
  const latest = data?.[0];
  const newest = latest?.stations?.map((s) => s.date).sort().at(-1);
  const age = latest ? Math.max(...latest.stations.map((s) => s.days_old ?? 0)) : null;
  const fresh = age != null && age <= FRESH_DAYS;
  return (
    <div className="app">
      <header className="masthead">
        <div className="shell">
          <Link to="/" className="brand" aria-label="Pakistan Water Watch, home">
            <Logo />
            <span className="brand-name">Pakistan<br />Water Watch</span>
          </Link>
          <nav className="nav" aria-label="Pages">
            {PAGES.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
            ))}
          </nav>
          <div className="head-tools">
            {newest && (
              <div className="chip">
                <span className="chip-orb" aria-hidden="true" />
                <span><b>{day(newest)}</b><small>Latest figures</small></span>
              </div>
            )}
            <Link to="/data" className="round" title={fresh ? 'Figures are up to date' : `Newest figures are ${age} days old`}
              aria-label={fresh ? 'Figures are up to date: open the data page' : `Newest figures are ${age} days old: open the data page`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 3.5c3.2 4 6 7.3 6 10.6A6 6 0 0 1 6 14.1c0-3.3 2.8-6.6 6-10.6Z" />
              </svg>
              {age != null && <span className={`dot${fresh ? '' : ' stale'}`} />}
            </Link>
          </div>
        </div>
      </header>
      <main className="shell">{children}</main>
      <footer>
        <div className="shell">
          <div>
            <p>
              {newest ? <>Latest figures for {day(newest)}. Data refreshed {stamp(latest.generated_at)}. </> : null}
              Figures from WAPDA and IRSA: since December 2026 from the Sindh Irrigation Department's official
              data feed, before that as republished by APP, UrduPoint, Pakistan Observer and others. Weather data
              by <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0).
            </p>
            <p>
              A student project, not an official source. See the <Link to="/about">sources and methods</Link>,
              the <Link to="/review">data review queue</Link>, or
              the <a href="https://github.com/arooj-zehra/pakistan-water-watch">code on GitHub</a>.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
