import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { api } from '../api';

/**
 * STATISTICS — every figure is calculated from the data the software already holds
 * (incidents, alerts, citizen reports, shelters, hospitals, routes, evacuations, resource dispatches).
 * Nothing is pre-filled: with no user-created data the charts show an empty state.
 */
type Scope = 'authority' | 'public';
export type StatsInput = {
  incidents: any[]; alerts: any[]; complaints?: any[]; shelters: any[]; hospitals: any[];
  routes: any[]; evacuations: any[]; risk?: any;
};

const SEV: Record<string, string> = { CRITICAL: '#ff4d5e', HIGH: '#ff9f0a', MODERATE: '#ffd60a', MEDIUM: '#ffd60a', LOW: '#30d158' };
const PAL = ['#3b9dff', '#22e1ff', '#8b7cf6', '#2de2b0', '#ff7ad9', '#ffb347', '#7aa7ff', '#5eead4'];
const pct = (n: number, t: number) => (t > 0 ? Math.round((n / t) * 1000) / 10 : 0);
const fmt = (n: number) => (n >= 1e7 ? `${(n / 1e7).toFixed(2)}Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(2)}L` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(Math.round(n)));
const up = (v: any) => String(v ?? 'UNKNOWN').toUpperCase();
const neon = (c: string) => ({ ['--c' as any]: c } as React.CSSProperties);

function tally(rows: any[], key: (r: any) => any) {
  const m = new Map<string, number>();
  rows.forEach(r => { const k = up(key(r) || 'UNKNOWN'); m.set(k, (m.get(k) || 0) + 1); });
  return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
const colorFor = (name: string, i: number) => SEV[name] || PAL[i % PAL.length];

function Card({ title, sub, span = 6, badge, children }: { title: string; sub?: string; span?: number; badge?: string; children: ReactNode }) {
  return <section className={`stat-card s${span}`}>
    <div className="stat-card-head"><div><h4>{title}</h4>{sub && <small>{sub}</small>}</div>{badge && <span className="stat-badge">{badge}</span>}</div>
    {children}
  </section>;
}
const Nothing = ({ text }: { text: string }) => <div className="stat-empty"><i /><p>{text}</p></div>;

/** list with neon progress bars: label · count · percentage */
function Breakdown({ rows, total, unit = '' }: { rows: { name: string; value: number; color?: string }[]; total: number; unit?: string }) {
  return <ul className={`stat-list ${rows.length > 6 ? 'stat-scroll' : ''}`}>{rows.map((r, i) => {
    const c = r.color || colorFor(r.name, i); const p = pct(r.value, total);
    return <li key={r.name}><span className="dotc neon" style={{ ...neon(c), background: c }} /><b>{r.name}</b><em>{unit ? `${fmt(r.value)} ${unit}` : fmt(r.value)}</em><strong>{p}%</strong><div className="bar"><i className="neon" style={{ ...neon(c), width: `${Math.max(2, p)}%`, background: c }} /></div></li>;
  })}</ul>;
}

function Donut({ rows, center, label }: { rows: { name: string; value: number; color?: string }[]; center: string; label: string }) {
  return <div className="donut">
    <ResponsiveContainer width="100%" height={196}>
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius={62} outerRadius={86} paddingAngle={rows.length > 1 ? 4 : 0} cornerRadius={6} stroke="none" isAnimationActive>
          {rows.map((r, i) => { const c = r.color || colorFor(r.name, i); return <Cell key={r.name} fill={c} className="neon" style={neon(c)} />; })}
        </Pie>
        <Tooltip content={<Tip />} />
      </PieChart>
    </ResponsiveContainer>
    <div className="donut-center"><strong>{center}</strong><small>{label}</small></div>
  </div>;
}

function Tip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return <div className="stat-tip">{label !== undefined && <b>{label}</b>}{payload.map((p: any, i: number) => <div key={i}><i style={{ background: p.color || p.payload?.fill || p.payload?.color }} />{p.name || p.dataKey}: <strong>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</strong></div>)}</div>;
}

function Kpi({ label, value, note, color }: { label: string; value: string; note: string; color: string }) {
  return <div className="stat-kpi neon-edge" style={neon(color)}><small>{label}</small><strong>{value}</strong><span>{note}</span></div>;
}

/** time buckets for the activity chart — always a continuous axis (≥14 buckets) so the wave is visible even with few events */
const STEPS = [60e3, 2 * 60e3, 5 * 60e3, 10 * 60e3, 15 * 60e3, 30 * 60e3, 3600e3, 2 * 3600e3, 3 * 3600e3, 6 * 3600e3, 12 * 3600e3, 86400e3, 2 * 86400e3, 7 * 86400e3];
function timeline(rows: { t: any; k: string }[]) {
  const pts = rows.map(r => ({ t: new Date(r.t).getTime(), k: r.k })).filter(r => Number.isFinite(r.t));
  if (!pts.length) return [];
  const min = Math.min(...pts.map(p => p.t)), max = Math.max(...pts.map(p => p.t)), span = Math.max(max - min, 1);
  const step = STEPS.find(st => span / st <= 12) || STEPS[STEPS.length - 1];
  const from0 = Math.floor(min / step) * step; const needed = Math.floor((max - from0) / step) + 1;
  const n = Math.min(30, Math.max(14, needed + 4)); let from = from0 - Math.floor((n - needed) / 2) * step;
  const limit = Math.max(Date.now(), max) + step; while (from + (n - 1) * step > limit && from > from0 - n * step) from -= step;
  const out = Array.from({ length: n }, (_, i) => {
    const d = new Date(from + i * step);
    return { label: step >= 86400e3 ? d.toLocaleDateString([], { day: '2-digit', month: 'short' }) : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), incidents: 0, alerts: 0, reports: 0 };
  });
  pts.forEach(p => { const idx = Math.floor((p.t - from) / step); if (idx >= 0 && idx < n) (out[idx] as any)[p.k] += 1; });
  return out;
}

/** continuously moving neon wave — amplitude follows real activity; calm baseline when idle */
function Wave({ color, level, active }: { color: string; level: number; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return; const ctx = c.getContext('2d'); if (!ctx) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, raf = 0, last = 0, t = 0, run = true;
    const resize = () => { const d = Math.min(window.devicePixelRatio || 1, 2), r = c.getBoundingClientRect(); W = r.width; H = r.height; c.width = Math.max(1, Math.floor(W * d)); c.height = Math.max(1, Math.floor(H * d)); ctx.setTransform(d, 0, 0, d, 0, 0); };
    const LAY = [{ a: 1, f: 1, s: 1.1, al: 1, w: 2.6 }, { a: .62, f: 1.7, s: -1.4, al: .5, w: 1.5 }, { a: .4, f: 2.7, s: 2, al: .3, w: 1 }];
    const amp = () => H * (active ? 0.14 + 0.3 * Math.min(1, level) : 0.05);
    const y = (x: number, l: typeof LAY[number]) => H * 0.56 + (Math.sin((x / W) * Math.PI * 3 * l.f + t * l.s) + 0.35 * Math.sin((x / W) * Math.PI * 1.2 * l.f - t * 0.7)) * amp() * l.a;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const cs = getComputedStyle(c); const glow = parseFloat(cs.getPropertyValue('--neon-r')) || 6; const hair = cs.getPropertyValue('--hairline') || 'rgba(255,255,255,.07)';
      ctx.strokeStyle = hair; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, (H / 4) * i); ctx.lineTo(W, (H / 4) * i); ctx.stroke(); }
      LAY.forEach((l, idx) => {
        ctx.beginPath(); for (let x = 0; x <= W; x += 3) { const yy = y(x, l); x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
        ctx.save(); ctx.globalAlpha = l.al; ctx.strokeStyle = color; ctx.lineWidth = l.w; ctx.shadowColor = color; ctx.shadowBlur = glow * 2; ctx.stroke(); ctx.restore();
        if (idx === 0) { ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, color + '55'); g.addColorStop(1, color + '00'); ctx.fillStyle = g; ctx.fill(); }
      });
      const dx = W - 16, dy = y(dx, LAY[0]); ctx.save(); ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = glow * 2.4; ctx.beginPath(); ctx.arc(dx, dy, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    };
    const loop = (ts: number) => { if (!run) return; if (last) t += Math.min((ts - last) / 1000, 0.05); last = ts; draw(); raf = requestAnimationFrame(loop); };
    resize(); const ro = new ResizeObserver(() => { resize(); if (still) draw(); }); ro.observe(c);
    if (still) { t = 2; draw(); } else raf = requestAnimationFrame(loop);
    return () => { run = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }, [color, level, active]);
  return <canvas ref={ref} className="wave-canvas" style={neon(color)} />;
}

function WaveCard({ title, color, active, level, value, unit, pctText, pctLabel, detail }: { title: string; color: string; active: boolean; level: number; value: string; unit: string; pctText: string; pctLabel: string; detail: string }) {
  return <div className="wave-card" style={neon(color)}>
    <div className="wave-head"><b><i className="neon" style={{ ...neon(color), background: color }} />{title}</b><span className={`wave-state ${active ? 'on' : ''}`}>{active ? 'ACTIVE' : 'STANDBY'}</span></div>
    <Wave color={color} level={level} active={active} />
    <div className="wave-foot"><div><strong>{value}</strong><small>{unit}</small></div><div className="wave-pct"><strong style={{ color }}>{pctText}</strong><small>{pctLabel}</small></div></div>
    <p>{detail}</p>
  </div>;
}

export default function Statistics({ scope, input }: { scope: Scope; input: StatsInput }) {
  const [resources, setResources] = useState<any[]>([]);
  useEffect(() => { if (scope === 'authority') api.resources().then((r: any) => setResources(Array.isArray(r) ? r : [])).catch(() => setResources([])); }, [scope]);

  const S = useMemo(() => {
    const incidents = input.incidents || [], alerts = input.alerts || [], complaints = input.complaints || [];
    const shelters = input.shelters || [], hospitals = input.hospitals || [], routes = input.routes || [], evacs = input.evacuations || [];
    const open = (s: any) => !['RESOLVED', 'CLOSED'].includes(up(s.status));
    const active = incidents.filter(open).length;
    const people = incidents.reduce((a, i) => a + (Number(i.affected_population) || 0), 0);
    const crit = incidents.filter(i => up(i.severity) === 'CRITICAL').length;
    const byType = tally(incidents, i => i.disaster_type);
    const bySev = ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'].map(n => ({ name: n, value: incidents.filter(i => up(i.severity) === n || (n === 'MODERATE' && up(i.severity) === 'MEDIUM')).length, color: SEV[n] })).filter(r => r.value);
    const stateMap = new Map<string, { people: number; n: number }>();
    incidents.forEach(i => { const k = up(i.state); const v = stateMap.get(k) || { people: 0, n: 0 }; v.people += Number(i.affected_population) || 0; v.n += 1; stateMap.set(k, v); });
    const byState = [...stateMap].map(([name, v]) => ({ name, people: v.people, incidents: v.n })).sort((a, b) => b.people - a.people).slice(0, 8);
    const sh = shelters.map(s => {
      const cap = Number(s.capacity ?? s.total ?? 0); const occ = s.occupancy != null ? Number(s.occupancy) : (s.available != null ? cap - Number(s.available) : 0);
      return { name: s.name || s.id, cap, occ: Math.max(0, occ), free: Math.max(0, cap - occ) };
    }).filter(s => s.cap > 0);
    const cap = sh.reduce((a, s) => a + s.cap, 0), occ = sh.reduce((a, s) => a + s.occ, 0);
    const hospOpen = hospitals.filter(h => h.open !== false).length;
    const alertsSev = tally(alerts, a => a.severity).map(r => ({ ...r, color: SEV[r.name] }));
    const official = alerts.filter(a => a.official).length;
    const evacStatus = tally(evacs, e => e.status); const evacPeople = evacs.reduce((a, e) => a + (Number(e.affected_population) || 0), 0);
    const routeType = tally(routes, r => r.route_type);
    const dist = routes.length ? routes.reduce((a, r) => a + (Number(r.distance_km) || 0), 0) / routes.length : 0;
    const eta = routes.length ? routes.reduce((a, r) => a + (Number(r.eta_minutes) || 0), 0) / routes.length : 0;
    const repCat = tally(complaints, c => c.category); const repStatus = tally(complaints, c => c.status);
    const resByType = (() => { const m = new Map<string, number>(); resources.forEach(r => m.set(up(r.resource_type), (m.get(up(r.resource_type)) || 0) + (Number(r.quantity) || 1))); return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value); })();
    const resStatus = tally(resources, r => r.status); const resQty = resByType.reduce((a, r) => a + r.value, 0);
    const tl = timeline([...incidents.map(i => ({ t: i.created_at, k: 'incidents' })), ...alerts.map(a => ({ t: a.created_at, k: 'alerts' })), ...complaints.map(c => ({ t: c.created_at, k: 'reports' }))]);
    return { incidents, alerts, complaints, active, people, crit, byType, bySev, byState, sh, cap, occ, hospitals, hospOpen, alertsSev, official, evacs, evacStatus, evacPeople, routes, routeType, dist, eta, repCat, repStatus, resByType, resStatus, resQty, tl };
  }, [input, resources]);

  const risk = input.risk; const score = Number(risk?.risk_score ?? 0); const prob = Number(risk?.probability ?? 0);
  const riskColor = score >= 80 ? SEV.CRITICAL : score >= 60 ? SEV.HIGH : score >= 40 ? SEV.MODERATE : SEV.LOW;
  const hasAny = S.incidents.length + S.alerts.length + S.complaints.length + S.routes.length + S.evacs.length + resources.length > 0;
  const isAuth = scope === 'authority';

  return <div className="stats">
    <div className="stats-intro"><span className="eyebrow">{isAuth ? 'COMMAND ANALYTICS' : 'PUBLIC SAFETY ANALYTICS'}</span><h2>STATISTICS</h2><p>Live figures calculated from the incidents, alerts, shelters, routes and resources currently in the system.</p></div>
    {!hasAny && <div className="stat-note"><b>No operational data yet.</b> Charts fill in automatically as incidents are reported, alerts broadcast, resources dispatched and simulations run. Shelter and hospital capacity below is the fixed baseline.</div>}

    <div className="stat-kpis">
      <Kpi label="TOTAL INCIDENTS" value={String(S.incidents.length)} note={`${S.active} active · ${pct(S.active, S.incidents.length)}%`} color="#3b9dff" />
      <Kpi label="CRITICAL SHARE" value={`${pct(S.crit, S.incidents.length)}%`} note={`${S.crit} of ${S.incidents.length} incidents`} color={SEV.CRITICAL} />
      <Kpi label="PEOPLE AFFECTED" value={fmt(S.people)} note={`${pct(S.evacPeople, S.people)}% under evacuation`} color="#22e1ff" />
      <Kpi label="ACTIVE ALERTS" value={String(S.alerts.length)} note={`${pct(S.official, S.alerts.length)}% official`} color="#ff9f0a" />
      <Kpi label="SHELTER OCCUPANCY" value={`${pct(S.occ, S.cap)}%`} note={`${fmt(S.cap - S.occ)} spaces free`} color="#2de2b0" />
      <Kpi label="HOSPITALS OPEN" value={`${pct(S.hospOpen, S.hospitals.length)}%`} note={`${S.hospOpen} of ${S.hospitals.length} ready`} color="#8b7cf6" />
      {isAuth ? <Kpi label="RESOURCES DISPATCHED" value={fmt(S.resQty)} note={`${resources.length} deployments`} color="#ff7ad9" />
              : <Kpi label="SAFE ROUTES" value={String(S.routes.length)} note={`${S.dist.toFixed(1)} km avg distance`} color="#ff7ad9" />}
      <Kpi label="AI RISK INDEX" value={risk ? `${score}/100` : '—'} note={risk ? `${prob}% probability · ${risk.risk_level || ''}` : 'No prediction yet'} color={riskColor} />
    </div>

    <div className="stats-grid">
      <Card title="Incidents by disaster type" sub="Count and share of all incidents" span={6} badge={`${S.incidents.length} total`}>
        {S.byType.length ? <>
          <div className="chart-h"><ResponsiveContainer width="100%" height={Math.max(150, S.byType.length * 44)}>
            <BarChart data={S.byType} layout="vertical" margin={{ left: 8, right: 18, top: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke="var(--hairline)" /><XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" width={92} tickLine={false} axisLine={false} />
              <Tooltip content={<Tip />} cursor={{ fill: 'var(--surface-3)' }} />
              <Bar dataKey="value" name="Incidents" radius={[0, 8, 8, 0]} barSize={16}>{S.byType.map((r, i) => <Cell key={r.name} fill={PAL[i % PAL.length]} className="neon" style={neon(PAL[i % PAL.length])} />)}</Bar>
            </BarChart></ResponsiveContainer></div>
          <Breakdown rows={S.byType} total={S.incidents.length} />
        </> : <Nothing text="No incidents reported yet." />}
      </Card>

      <Card title="Severity distribution" sub="Share of incidents by severity" span={6}>
        {S.bySev.length ? <div className="split"><Donut rows={S.bySev} center={String(S.incidents.length)} label="INCIDENTS" /><Breakdown rows={S.bySev} total={S.incidents.length} /></div> : <Nothing text="Severity appears once incidents exist." />}
      </Card>

      <Card title="Activity timeline" sub="Incidents, alerts and citizen reports over time" span={12} badge={S.tl.length ? 'LIVE' : undefined}>
        {S.tl.length ? <div className="chart-h"><ResponsiveContainer width="100%" height={250}>
          <AreaChart data={S.tl} margin={{ left: -14, right: 12, top: 8, bottom: 0 }}>
            <defs>{[['gi', '#3b9dff'], ['ga', '#ff9f0a'], ['gr', '#2de2b0']].map(([id, c]) => <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity=".45" /><stop offset="100%" stopColor={c} stopOpacity="0" /></linearGradient>)}</defs>
            <CartesianGrid vertical={false} stroke="var(--hairline)" /><XAxis dataKey="label" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <Tooltip content={<Tip />} />
            <Area type="monotone" dataKey="incidents" name="Incidents" stroke="#3b9dff" strokeWidth={2.4} fill="url(#gi)" className="neon" style={neon('#3b9dff')} />
            <Area type="monotone" dataKey="alerts" name="Alerts" stroke="#ff9f0a" strokeWidth={2.2} fill="url(#ga)" className="neon" style={neon('#ff9f0a')} />
            {isAuth && <Area type="monotone" dataKey="reports" name="Citizen reports" stroke="#2de2b0" strokeWidth={2.2} fill="url(#gr)" className="neon" style={neon('#2de2b0')} />}
          </AreaChart></ResponsiveContainer></div> : <Nothing text="The timeline starts when the first incident or alert is created." />}
        <div className="legend-row"><span><i style={{ background: '#3b9dff' }} />Incidents</span><span><i style={{ background: '#ff9f0a' }} />Alerts</span>{isAuth && <span><i style={{ background: '#2de2b0' }} />Citizen reports</span>}</div>
      </Card>

      <Card title="Most affected states" sub="People affected by state, with share" span={7}>
        {S.byState.length ? <>
          <div className="chart-h"><ResponsiveContainer width="100%" height={230}>
            <BarChart data={S.byState} margin={{ left: -8, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--hairline)" /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => v.length > 9 ? `${v.slice(0, 8)}…` : v} /><YAxis tickLine={false} axisLine={false} tickFormatter={(v: number) => fmt(v)} />
              <Tooltip content={<Tip />} cursor={{ fill: 'var(--surface-3)' }} />
              <Bar dataKey="people" name="People affected" radius={[8, 8, 0, 0]} barSize={26} fill="#22e1ff" className="neon" style={neon('#22e1ff')} />
            </BarChart></ResponsiveContainer></div>
          <Breakdown rows={S.byState.map(s => ({ name: s.name, value: s.people }))} total={S.people} unit="people" />
        </> : <Nothing text="State-wise exposure appears with the first incident." />}
      </Card>

      <Card title="AI risk gauge" sub="Latest model prediction" span={5} badge={risk?.risk_level}>
        {risk ? <div className="gauge">
          <ResponsiveContainer width="100%" height={170}>
            <PieChart><Pie data={[{ v: score }, { v: Math.max(0, 100 - score) }]} dataKey="v" startAngle={180} endAngle={0} innerRadius={70} outerRadius={92} cy="92%" stroke="none" cornerRadius={8} paddingAngle={2}>
              <Cell fill={riskColor} className="neon" style={neon(riskColor)} /><Cell fill="var(--surface-3)" /></Pie></PieChart>
          </ResponsiveContainer>
          <div className="gauge-center"><strong style={{ color: riskColor }}>{score}</strong><small>/ 100</small></div>
          <ul className="stat-list tight"><li><span className="dotc neon" style={{ ...neon('#8b7cf6'), background: '#8b7cf6' }} /><b>Probability</b><em /><strong>{prob}%</strong><div className="bar"><i className="neon" style={{ ...neon('#8b7cf6'), width: `${prob}%`, background: '#8b7cf6' }} /></div></li>
            {risk.prediction_window && <li><span className="dotc" style={{ background: 'var(--text-3)' }} /><b>Prediction window</b><em>{risk.prediction_window}</em></li>}</ul>
        </div> : <Nothing text="No AI prediction generated yet." />}
      </Card>

      <Card title="Shelter capacity" sub="Occupancy per relief shelter" span={7} badge={`${pct(S.occ, S.cap)}% full`}>
        {S.sh.length ? <ul className="stat-list roomy stat-scroll tall">{S.sh.map(s => { const p = pct(s.occ, s.cap); const c = p >= 85 ? SEV.CRITICAL : p >= 60 ? SEV.HIGH : '#2de2b0'; return <li key={s.name}><span className="dotc neon" style={{ ...neon(c), background: c }} /><b>{s.name}</b><em>{fmt(s.occ)} / {fmt(s.cap)}</em><strong>{p}%</strong><div className="bar thick"><i className="neon" style={{ ...neon(c), width: `${Math.max(2, p)}%`, background: c }} /></div><small>{fmt(s.free)} spaces available</small></li>; })}</ul> : <Nothing text="No shelter capacity data." />}
      </Card>

      <Card title="Hospital readiness" sub="Open vs unavailable" span={5}>
        {S.hospitals.length ? <div className="split"><Donut rows={[{ name: 'OPEN', value: S.hospOpen, color: '#2de2b0' }, ...(S.hospitals.length - S.hospOpen ? [{ name: 'UNAVAILABLE', value: S.hospitals.length - S.hospOpen, color: SEV.CRITICAL }] : [])]} center={`${pct(S.hospOpen, S.hospitals.length)}%`} label="OPEN" />
          <Breakdown rows={[{ name: 'OPEN', value: S.hospOpen, color: '#2de2b0' }, { name: 'UNAVAILABLE', value: S.hospitals.length - S.hospOpen, color: SEV.CRITICAL }].filter(r => r.value > 0)} total={S.hospitals.length} /></div> : <Nothing text="No hospital data." />}
      </Card>

      <Card title="Alerts" sub="By severity and verification" span={4} badge={`${S.alerts.length}`}>
        {S.alerts.length ? <><Breakdown rows={S.alertsSev} total={S.alerts.length} />
          <div className="mini-split"><span>Official <strong>{pct(S.official, S.alerts.length)}%</strong></span><span>Unverified <strong>{pct(S.alerts.length - S.official, S.alerts.length)}%</strong></span></div></> : <Nothing text="No active alerts." />}
      </Card>

      <Card title="Evacuation orders" sub="By status" span={4} badge={S.evacs.length ? `${fmt(S.evacPeople)} people` : undefined}>
        {S.evacStatus.length ? <Breakdown rows={S.evacStatus} total={S.evacs.length} /> : <Nothing text="No evacuation orders issued." />}
      </Card>

      <Card title="Safe routes" sub="By route type" span={4} badge={S.routes.length ? `${S.dist.toFixed(1)} km · ${Math.round(S.eta)} min avg` : undefined}>
        {S.routeType.length ? <Breakdown rows={S.routeType} total={S.routes.length} /> : <Nothing text="No routes generated yet. Run the simulation or plan an evacuation." />}
      </Card>

      {isAuth && <>
        <Card title="Resources dispatched" sub="Units by type" span={6} badge={S.resQty ? `${fmt(S.resQty)} units` : undefined}>
          {S.resByType.length ? <><div className="chart-h"><ResponsiveContainer width="100%" height={Math.max(140, S.resByType.length * 40)}>
            <BarChart data={S.resByType} layout="vertical" margin={{ left: 8, right: 18, top: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke="var(--hairline)" /><XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} />
              <Tooltip content={<Tip />} cursor={{ fill: 'var(--surface-3)' }} />
              <Bar dataKey="value" name="Units" radius={[0, 8, 8, 0]} barSize={14}>{S.resByType.map((r, i) => <Cell key={r.name} fill={PAL[(i + 2) % PAL.length]} className="neon" style={neon(PAL[(i + 2) % PAL.length])} />)}</Bar>
            </BarChart></ResponsiveContainer></div>
            <Breakdown rows={S.resByType} total={S.resQty} unit="units" /></> : <Nothing text="No resources dispatched yet." />}
        </Card>
        <Card title="Deployment status" sub="Share of dispatches by status" span={3}>
          {S.resStatus.length ? <><Donut rows={S.resStatus} center={String(resources.length)} label="DISPATCHES" /><Breakdown rows={S.resStatus} total={resources.length} /></> : <Nothing text="No dispatch records." />}
        </Card>
        <Card title="Citizen reports" sub="By category and status" span={3} badge={S.complaints.length ? `${S.complaints.length}` : undefined}>
          {S.repCat.length ? <><Breakdown rows={S.repCat} total={S.complaints.length} />
            <div className="mini-split"><span>Resolved <strong>{pct(S.repStatus.filter(r => ['RESOLVED', 'CLOSED'].includes(r.name)).reduce((a, r) => a + r.value, 0), S.complaints.length)}%</strong></span><span>Pending <strong>{pct(S.repStatus.filter(r => !['RESOLVED', 'CLOSED'].includes(r.name)).reduce((a, r) => a + r.value, 0), S.complaints.length)}%</strong></span></div></> : <Nothing text="No citizen reports received." />}
        </Card>
      </>}
    </div>

    <div className="stat-section-title"><h3>System status</h3><span>Live activity of the four working modules</span></div>
    <div className="wave-grid">
      <WaveCard title="Incident monitoring" color="#3b9dff" active={S.incidents.length > 0} level={S.incidents.length / 8} value={String(S.incidents.length)} unit="incidents tracked" pctText={`${pct(S.active, S.incidents.length)}%`} pctLabel="still active" detail={S.incidents.length ? `${S.crit} critical · ${S.byType.length} disaster types` : 'Waiting for the first incident report'} />
      <WaveCard title="Alert service" color="#ff9f0a" active={S.alerts.length > 0} level={S.alerts.length / 6} value={String(S.alerts.length)} unit="alerts live" pctText={`${pct(S.official, S.alerts.length)}%`} pctLabel="official" detail={S.alerts.length ? `${S.alertsSev.map(a => `${a.value} ${a.name.toLowerCase()}`).join(' · ')}` : 'No alerts broadcast yet'} />
      <WaveCard title="Response operations" color="#2de2b0" active={S.routes.length + S.evacs.length + resources.length > 0} level={(S.routes.length + S.evacs.length + resources.length) / 10} value={String(S.routes.length + S.evacs.length + resources.length)} unit="actions in motion" pctText={`${pct(S.evacPeople, S.people)}%`} pctLabel="people evacuated" detail={`${resources.length} dispatches · ${S.routes.length} routes · ${S.evacs.length} evacuation orders`} />
      <WaveCard title="AI intelligence" color="#8b7cf6" active={!!risk && (score > 0 || prob > 0)} level={score / 100} value={risk ? `${score}` : '—'} unit="risk index / 100" pctText={risk ? `${prob}%` : '—'} pctLabel="probability" detail={risk ? `${risk.risk_level || ''} risk · ${risk.prediction_window || 'next hours'}` : 'No prediction generated yet'} />
    </div>
  </div>;
}