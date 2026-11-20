import React, { useState } from "react";
import { Activity, ArrowRight, Bell, CalendarDays, CheckCheck, ChevronRight, ClipboardList, Clock3, Pill, Plus, ShieldCheck, Users } from "lucide-react";

function DoseTrend({ chart, chartMax }) {
  const [period, setPeriod] = useState(7);
  const [focusedDay, setFocusedDay] = useState(null);
  const visibleDays = chart.slice(-period);
  const total = visibleDays.reduce((sum, day) => sum + day.taken + day.ignored, 0);
  const point = (value, index) => [48 + index * 504 / (visibleDays.length - 1), 180 - value / chartMax * 140];
  const line = (key) => visibleDays.map((day, index) => point(day[key], index).join(",")).join(" ");
  const ticks = [...new Set([0, Math.round(chartMax / 2), chartMax])];
  const selectedDay = focusedDay === null ? null : visibleDays[focusedDay];

  return <section className="trend-section" aria-labelledby="trend-heading">
    <div className="section-heading">
      <div><p className="section-kicker">EVOLUCIÓN DEL SEGUIMIENTO</p><h2 id="trend-heading">Cada toma, en perspectiva.</h2></div>
      <label className="period-control"><CalendarDays size={16} aria-hidden="true" /><select aria-label="Periodo del gráfico" value={period} onChange={(event) => { setPeriod(Number(event.target.value)); setFocusedDay(null); }}><option value={7}>Últimos 7 días</option><option value={3}>Últimos 3 días</option></select></label>
    </div>
    <div className="trend-summary"><div><strong>{total}</strong><span>dosis registradas en el periodo</span></div><div className="chart-legend"><span><i className="legend-taken" />Tomadas</span><span><i className="legend-ignored" />Omitidas</span></div></div>
    <div className="trend-plot">
      <svg viewBox="0 0 600 220" role="group" aria-labelledby="trend-title trend-description">
        <title id="trend-title">Tomas registradas, últimos {period} días</title>
        <desc id="trend-description">{visibleDays.map((day) => `${day.label}: ${day.taken} tomadas, ${day.ignored} omitidas`).join("; ")}</desc>
        {ticks.map((tick) => <g key={tick} className="chart-grid-line"><line x1="48" x2="552" y1={point(tick, 0)[1]} y2={point(tick, 0)[1]} /><text x="27" y={point(tick, 0)[1] + 4}>{tick}</text></g>)}
        {total > 0 && <>
          <polyline points={line("ignored")} className="series-ignored" />
          <polyline points={line("taken")} className="series-taken" />
        </>}
        {visibleDays.map((day, index) => <g key={`${period}-${index}`}>
          <text className={`chart-day ${index === visibleDays.length - 1 ? "chart-day-current" : ""}`} x={point(0, index)[0]} y="211" textAnchor="middle">{day.label}</text>
          <g tabIndex="0" role="button" aria-label={`${day.label}: ${day.taken} tomadas y ${day.ignored} omitidas`} className={`chart-hit ${focusedDay === index ? "focused" : ""}`} onFocus={() => setFocusedDay(index)} onBlur={() => setFocusedDay(null)} onMouseEnter={() => setFocusedDay(index)} onMouseLeave={() => setFocusedDay(null)} onClick={() => setFocusedDay(index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setFocusedDay(index); } }}>
            <rect x={point(0, index)[0] - 20} y="26" width="40" height="162" rx="3" />
            {total > 0 && <><circle className="dot-ignored" cx={point(day.ignored, index)[0]} cy={point(day.ignored, index)[1]} r="4" /><circle className="dot-taken" cx={point(day.taken, index)[0]} cy={point(day.taken, index)[1]} r="4" /></>}
          </g>
        </g>)}
      </svg>
      {!total && <div className="chart-empty"><Activity size={20} /><span>Aún no hay tomas en este periodo</span></div>}
    </div>
    <div className="chart-detail" aria-live="polite">{selectedDay ? <><span className="chart-detail-day">{selectedDay.label}</span><strong>{selectedDay.taken} tomadas</strong><span>{selectedDay.ignored} omitidas</span></> : <><ShieldCheck size={15} /><span>Registros por fecha de dosis programada.</span></>}</div>
  </section>;
}

export default function DashboardOverview({ adherence, taken, recordCount, patientCount, activeCount, prescriptionCount, alerts, lowStock, chart, chartMax, openPatient }) {
  return <>
    <section className="overview-band" aria-label="Indicadores de seguimiento">
      <div className="adherence-feature">
        <div className="feature-heading"><span className="section-kicker">CONTINUIDAD DEL TRATAMIENTO</span><Activity size={22} strokeWidth={1.5} /></div>
        <div className="feature-body"><div><h2>Tomas confirmadas</h2><strong className="feature-number">{adherence === null ? "—" : adherence}<span>{adherence !== null && "%"}</span></strong><p>{taken} de {recordCount} registros</p></div>
          <div className="adherence-gauge" role="img" aria-label={adherence === null ? "Sin tomas registradas" : `${adherence}% de tomas confirmadas`}><svg viewBox="0 0 120 120" aria-hidden="true"><circle className="gauge-track" cx="60" cy="60" r="50" /><circle className="gauge-value" cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${adherence ?? 0} 100`} /></svg><CheckCheck size={29} strokeWidth={1.5} /></div>
        </div>
        <div className="feature-footer"><span>Sobre las tomas registradas</span><a href="#history" aria-label="Consultar historial de tomas">Ver historial <ArrowRight size={16} /></a></div>
      </div>
      <div className="overview-secondary">
        <div className="registry-metrics"><a href="#patients" className="registry-metric"><div><Users size={20} strokeWidth={1.5} /><ArrowRight size={16} /></div><strong>{patientCount}</strong><h3>Pacientes registrados</h3><p>Personas bajo seguimiento</p></a><a href="#prescriptions" className="registry-metric"><div><ClipboardList size={20} strokeWidth={1.5} /><ArrowRight size={16} /></div><strong>{activeCount}</strong><h3>Recetas vigentes</h3><p>{prescriptionCount} recetas en total</p></a></div>
        <a href="#alerts" className="pending-metric"><div className="pending-symbol"><Clock3 size={23} strokeWidth={1.5} /></div><div><h3>Dosis pendientes</h3><p>{alerts.length ? "En espera de confirmación" : "Sin confirmaciones pendientes"}</p></div><strong>{alerts.length}</strong><ArrowRight size={19} /></a>
      </div>
    </section>
    <div className="clinical-grid">
      <DoseTrend chart={chart} chartMax={chartMax} />
      <aside className="clinical-priorities" aria-labelledby="priorities-heading">
        <div className="section-heading"><div><p className="section-kicker">CENTRO DE SEGUIMIENTO</p><h2 id="priorities-heading">Prioridades clínicas</h2></div><ShieldCheck size={21} strokeWidth={1.5} /></div>
        <a className="priority-row" href="#alerts"><span className={`priority-icon ${alerts.length ? "preventive" : ""}`}><Bell size={19} /></span><div><strong>Dosis sin confirmar</strong><p>{alerts.length ? "Seguimiento pendiente" : "Sin pendientes"}</p></div><span className="priority-count">{alerts.length}</span><ChevronRight size={16} /></a>
        <a className="priority-row" href="#medications"><span className={`priority-icon ${lowStock.length ? "preventive" : ""}`}><Pill size={19} /></span><div><strong>Existencias bajas</strong><p>10 unidades o menos</p></div><span className="priority-count">{lowStock.length}</span><ChevronRight size={16} /></a>
        {!alerts.length && !lowStock.length && <div className="priorities-clear"><CheckCheck size={18} /><span>Sin pendientes de dosis ni alertas de existencias.</span></div>}
        <div className="care-note"><p className="section-kicker">ATENCIÓN CON CONTINUIDAD</p><h3>El cuidado empieza<br />con una persona.</h3><button onClick={openPatient}>Registrar paciente <Plus size={17} /></button></div>
      </aside>
    </div>
  </>;
}
