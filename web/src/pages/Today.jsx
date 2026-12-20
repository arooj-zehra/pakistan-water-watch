import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import HeroTank from '../components/HeroTank.jsx';
import { ErrorBox, Loading } from '../components/Status.jsx';
import { historyRows, useData } from '../data.js';
import { change, cusecs, day, dayOfYear, feet, whole } from '../format.js';

const NEAR_DEAD_FT = 10;
const STALE_DAYS = 2;
const SPARK_DAYS = 60;
const TREND_DAYS = 30;
const MINI_DAYS = 14;
const STEADY = 0.05; // within 5% of today's inflow counts as steady

const AXIS = { fontSize: 11, fill: '#56657f', fontFamily: 'Manrope, system-ui, sans-serif' };

function lastDays(rows, endIso, n, key) {
  const byDate = new Map(rows.map((r) => [r.date, r[key]]));
  const [y, m, d] = endIso.split('-').map(Number);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const iso = new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10);
    out.push({ date: iso, v: byDate.get(iso) ?? null });
  }
  return out;
}

// Last 60 days of inflow against the usual range for those days of the year
function recentVsNormal(rows, clim, endIso) {
  return lastDays(rows, endIso, SPARK_DAYS, 'inflow_cusecs').map(({ date, v }) => {
    const k = dayOfYear(date) - 1;
    return {
      date,
      inflow: v,
      band: clim.p10[k] != null ? [clim.p10[k], clim.p90[k]] : null,
      median: clim.p50[k],
    };
  });
}

function Tip({ active, payload, render }) {
  if (!active || !payload?.length) return null;
  return <div className="tip">{render(payload[0].payload)}</div>;
}

function Sparkline({ data, id }) {
  return (
    <div className="spark">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1e63b8" stopOpacity="0.28" />
              <stop offset="1" stopColor="#1e63b8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <YAxis hide domain={['dataMin', 'dataMax']} />
          <Area dataKey="v" stroke="#1e63b8" strokeWidth={1.8} fill={`url(#sp-${id})`} connectNulls isAnimationActive={false} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function FlowTubes({ inflow, outflow }) {
  const top = Math.max(inflow, outflow) * 1.18;
  const H = 104;
  const tubes = [
    { x: 74, v: inflow, label: 'Inflow', grad: 'ft-in' },
    { x: 150, v: outflow, label: 'Outflow', grad: 'ft-out' },
  ];
  return (
    <svg viewBox="0 0 260 190" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="ft-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8f6f1" /><stop offset="1" stopColor="#d9e6f7" />
        </linearGradient>
        <linearGradient id="ft-in" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b5f0db" /><stop offset="1" stopColor="#3aa585" />
        </linearGradient>
        <linearGradient id="ft-out" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9cc8f2" /><stop offset="1" stopColor="#1f4fa6" />
        </linearGradient>
        <linearGradient id="ft-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.9" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      
      {tubes.map(({ x, v, label, grad }) => {
        const h = (v / top) * H;
        const yTop = 30 + (H - h);
        return (
          <g key={label}>
            <rect x={x} y="22" width="38" height={H + 16} rx="19" fill="#fff" fillOpacity="0.45" stroke="#fff" strokeWidth="2" />
            <rect x={x + 4} y={yTop} width="30" height={h + 4} rx="15" fill={`url(#${grad})`} />
            <rect x={x + 8} y="30" width="7" height={H - 4} rx="3.5" fill="url(#ft-shine)" />
            <g transform={`translate(${x + 19} ${Math.max(yTop - 16, 6)})`}>
              <rect x="-31" y="-12" width="62" height="22" rx="11" fill="#fff" stroke="#fff" />
              <text textAnchor="middle" y="4" fontSize="12" fontWeight="700" fill="#0e1f3d" fontFamily="Manrope, system-ui, sans-serif">
                {v >= 10000 ? `${(v / 1000).toFixed(1)}k` : whole(v)}
              </text>
            </g>
            <text x={x + 19} y={H + 52} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0e1f3d"
              fontFamily="Archivo, Arial, sans-serif" letterSpacing="0.5">{label.toUpperCase()}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Ring({ pct }) {
  const r = [70, 56, 43, 31];
  const C = 2 * Math.PI * r[0];
  const shown = Math.min(pct, 100) / 100;
  return (
    <svg viewBox="0 0 170 170" width="150" height="150" aria-hidden="true">
      <defs>
        <linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fdcc2" /><stop offset="1" stopColor="#13306a" />
        </linearGradient>
        <radialGradient id="ring-core" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#dfe9f6" />
        </radialGradient>
      </defs>
      <circle cx="85" cy="85" r={r[0]} fill="none" stroke="#fff" strokeWidth="10" />
      <circle cx="85" cy="85" r={r[0]} fill="none" stroke="url(#ring-g)" strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${C * shown} ${C}`} transform="rotate(-90 85 85)" />
      <circle cx="85" cy="85" r={r[1]} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.5" />
      <circle cx="85" cy="85" r={r[2]} fill="none" stroke="#c9d5e6" strokeWidth="1" strokeDasharray="2 4" />
      <circle cx="85" cy="85" r={r[3] + 6} fill="url(#ring-core)" stroke="#fff" strokeWidth="1.5" />
      <text x="85" y="92" textAnchor="middle" fontSize="23" fontWeight="700" fill="#0e1f3d" fontFamily="Manrope, system-ui, sans-serif">{pct}%</text>
    </svg>
  );
}

function trendWord(p50, today) {
  if (p50 > today * (1 + STEADY)) return { text: 'Rising', color: '#3aa585' };
  if (p50 < today * (1 - STEADY)) return { text: 'Falling', color: '#f0b443' };
  return { text: 'Steady', color: '#1e63b8' };
}

function NextDays({ fc }) {
  if (!fc?.forecasts?.length) return null;
  return (
    <section className="card b-next" aria-labelledby="next-title">
      <div className="card-head">
        <h2 className="card-title" id="next-title">Inflow forecast, next 10 days</h2>
        <Link to="/forecast">All forecasts</Link>
      </div>
      <ul className="next-list">
        {fc.forecasts.map((f) => {
          const t = trendWord(f.p50, fc.inflow_today);
          return (
            <li key={f.h}>
              <span className="next-orb" aria-hidden="true">+{f.h}d</span>
              <span><b>{day(f.target_date, false)}</b>: about {cusecs(f.p50)} cusecs</span>
              <span className="range">{cusecs(f.p05)} to {cusecs(f.p95)}</span>
              <span className="pill"><span className="status-dot" style={{ background: t.color }} />{t.text}</span>
              <Link to="/forecast" className="chev" aria-label={`Forecast details for ${day(f.target_date)}`}>›</Link>
            </li>
          );
        })}
      </ul>
      <p className="card-sub" style={{ marginTop: 8 }}>Ranges hold the true value 9 times in 10 when the model is well calibrated. Compared with today's {cusecs(fc.inflow_today)} cusecs.</p>
    </section>
  );
}

export default function Today() {
  const { data, error, loading } = useData('latest', 'history', 'climatology');
  const fcData = useData('forecast');
  const [sel, setSel] = useState(0);
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const [latest, history, climatology] = data;
  const stations = latest.stations;
  const s = stations[Math.min(sel, stations.length - 1)];
  const rows = historyRows(history, s.id);
  const clim = climatology.stations[s.id]?.inflow_cusecs;
  const fc = fcData.data?.[0]?.stations?.[s.id];

  const prev = s.previous;
  const p = prev && (Date.parse(s.date) - Date.parse(prev.date)) / 864e5 === 1 ? prev : {};
  const above = s.dead_level_ft != null && s.level_ft != null ? s.level_ft - s.dead_level_ft : null;
  const usable = above != null ? Math.round((above / (s.max_level_ft - s.dead_level_ft)) * 100) : null;
  const levelChange = change(s.level_ft, p.level_ft, 'ft', 2);
  const inChange = change(s.inflow_cusecs, p.inflow_cusecs, 'cusecs');
  const outChange = change(s.outflow_cusecs, p.outflow_cusecs, 'cusecs');
  const trend = lastDays(rows, s.date, TREND_DAYS, 'level_ft');
  const then = lastDays(rows, s.date, TREND_DAYS + 1, 'level_ft').find((r) => r.v != null && r.date !== s.date);
  const tide = then ? { level: then.v, label: `On ${day(then.date, false)}` } : null;
  const spark = clim ? recentVsNormal(rows, clim, s.date) : [];
  const usual = clim?.p50[dayOfYear(s.date) - 1];
  const pctUsual = usual && s.inflow_cusecs != null ? Math.round((s.inflow_cusecs / usual) * 100) : null;
  const net = s.inflow_cusecs != null && s.outflow_cusecs != null ? s.inflow_cusecs - s.outflow_cusecs : null;

  return (
    <>
      {above != null && above <= NEAR_DEAD_FT && (
        <p className="warning">
          {s.name} is {whole(above)} ft above its dead level of {whole(s.dead_level_ft)} ft. Water below the dead
          level can't be released for irrigation or power.
        </p>
      )}
      {s.days_old > STALE_DAYS && (
        <p className="notice">These are the newest published figures, from {day(s.date)} ({s.days_old} days ago). Official figures arrive two to three days late.</p>
      )}

      <HeroTank station={s} tide={tide}>
        <p className="plate-eyebrow">
          <span className="status-dot" style={{ background: s.days_old > 5 ? '#f0b443' : '#5fd38a' }} />
          Reservoir levels today
        </p>
        <h1 className="plate-name">{s.name}</h1>
        <p className="plate-river">On the {s.river}, figures for {day(s.date)} (24-hour means to 06:00 PKT)</p>
        <div className="plate-level">{feet(s.level_ft)}<small>ft</small></div>
        <ul className="plate-chips">
          {levelChange && <li><span className={`delta delta-${levelChange.dir}`}>{levelChange.text} since the day before</span></li>}
          {tide && s.level_ft != null && (
            <li><span className={`delta delta-${s.level_ft < tide.level ? 'down' : 'up'}`}>
              {feet(Math.abs(s.level_ft - tide.level))} ft {s.level_ft < tide.level ? 'lower' : 'higher'} than on {tide.label.replace('On ', '')}
            </span></li>
          )}
          {above != null && <li><span className="delta">{whole(above)} ft above the dead level</span></li>}
        </ul>
        <div className="segmented plate-switch" role="group" aria-label="Choose a dam">
          {stations.map((t, i) => (
            <button key={t.id} type="button" aria-pressed={t.id === s.id} onClick={() => setSel(i)}>
              {t.name} <span className="soft">{feet(t.level_ft)} ft</span>
            </button>
          ))}
        </div>
      </HeroTank>

      <div className="bento">
        <section className="card b-trend" aria-labelledby="trend-title">
          <h2 className="card-title center" id="trend-title">Water level, last {TREND_DAYS} days</h2>
          <div style={{ height: 190 }}>
            <ResponsiveContainer>
              <AreaChart data={trend} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="lvl-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#5fb3dd" stopOpacity="0.45" />
                    <stop offset="1" stopColor="#8fdcc2" stopOpacity="0.05" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#d9e1ec" vertical={false} />
                <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(d) => day(d, false)} interval={6} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={46} domain={['auto', 'auto']} tickFormatter={(v) => whole(v)} />
                <Tooltip content={<Tip render={(d) => (<><strong>{day(d.date)}</strong><div>{d.v != null ? `${feet(d.v)} ft` : 'no report that day'}</div></>)} />} />
                <Area dataKey="v" stroke="#13306a" strokeWidth={2} fill="url(#lvl-fill)" connectNulls isAnimationActive={false}
                  dot={false} activeDot={{ r: 4, fill: '#13306a', stroke: '#fff', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card flow-card b-flow" aria-label={`Inflow ${cusecs(s.inflow_cusecs)} cusecs, outflow ${cusecs(s.outflow_cusecs)} cusecs`}>
          <FlowTubes inflow={s.inflow_cusecs ?? 0} outflow={s.outflow_cusecs ?? 0} />
          {net != null && (
            <p className="flow-caption">
              {Math.abs(net) < 500 ? 'Inflow and outflow are about equal, so the level is holding.'
                : net < 0 ? `Releasing ${cusecs(-net)} cusecs more than flows in, so the lake is falling.`
                  : `Holding back ${cusecs(net)} cusecs of the inflow, so the lake is filling.`}
            </p>
          )}
        </section>

        <div className="small-pair b-small">
          <section className="card">
            <h2 className="card-title">Inflow</h2>
            <div className="metric">{cusecs(s.inflow_cusecs)}<small>cusecs</small></div>
            {inChange && <span className={`delta delta-${inChange.dir}`}>{inChange.text}</span>}
            <Sparkline id="in" data={lastDays(rows, s.date, MINI_DAYS, 'inflow_cusecs')} />
          </section>
          <section className="card">
            <h2 className="card-title">Outflow</h2>
            <div className="metric">{cusecs(s.outflow_cusecs)}<small>cusecs</small></div>
            {outChange && <span className={`delta delta-${outChange.dir}`}>{outChange.text}</span>}
            <Sparkline id="out" data={lastDays(rows, s.date, MINI_DAYS, 'outflow_cusecs')} />
          </section>
        </div>

        {pctUsual != null && (
          <section className="card ring-card b-ring" aria-labelledby="ring-title">
            <Ring pct={pctUsual} />
            <h2 className="card-title" id="ring-title">Of usual inflow</h2>
            <p className="card-sub">Usual for {day(s.date, false)}: {cusecs(usual)} cusecs</p>
          </section>
        )}

        <NextDays fc={fc} />
      </div>

      {spark.length > 0 && (
        <section className="card wide-card" aria-labelledby="spark-title">
          <h2 className="card-title center" id="spark-title">{s.name} inflow, last {SPARK_DAYS} days, against the usual range</h2>
          <ul className="legend" style={{ justifyContent: 'center' }}>
            <li><span style={{ background: '#13306a', height: 3 }} />Reported inflow</li>
            <li><span style={{ background: 'var(--water-mid)' }} />Usual range (middle 80% of past years)</li>
            <li><span style={{ borderTop: '2px dashed #56657f', height: 0 }} />Usual (median)</li>
          </ul>
          <div style={{ height: 240 }}>
            <ResponsiveContainer>
              <ComposedChart data={spark} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#d9e1ec" vertical={false} />
                <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(d) => day(d, false)} interval={9} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={52} domain={[0, 'auto']} tickFormatter={(v) => whole(v)} />
                <Tooltip content={<Tip render={(d) => (<>
                  <strong>{day(d.date)}</strong>
                  <div>{d.inflow != null ? `${cusecs(d.inflow)} cusecs` : 'no report that day'}</div>
                  {d.median != null && <div className="soft">usual: {cusecs(d.median)} cusecs</div>}
                </>)} />} />
                <Area dataKey="band" stroke="none" fill="var(--water-mid)" isAnimationActive={false} />
                <Line dataKey="median" stroke="#56657f" strokeDasharray="4 4" dot={false} strokeWidth={1.2} isAnimationActive={false} />
                <Line dataKey="inflow" stroke="#13306a" strokeWidth={2} connectNulls={false} isAnimationActive={false}
                  dot={{ r: 2.4, fill: '#13306a', stroke: 'none' }} activeDot={{ r: 4.5, fill: '#13306a', stroke: '#fff', strokeWidth: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-note">Source: {s.source_name}. Usual range from {climatology.stations[s.id]?.years?.length ?? 'past'} years of daily figures.</p>
        </section>
      )}
    </>
  );
}
