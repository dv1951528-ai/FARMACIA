import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bell, CalendarDays, Check, CheckCheck, CircleAlert, Clock3, FlaskConical, HeartPulse, History, LayoutDashboard, LoaderCircle, Pill, RefreshCw, UserRound, X } from "lucide-react";
import { createDemo, refreshDemo } from "../demo.js";
import { createPatientApi, nextDoseAt, scopePatient, treatmentStatus } from "../patient.js";
import "../patient.css";
import { adherenceApi, demoMode, inventoryApi } from "../platform.js";
import { apiRequest } from "../apiClient.js";
import { resetDemoData } from "../demoApi.js";
import { enqueueAdherence } from "../offline-db.js";
import PharmacyMap from "./PharmacyMap.jsx";

const api = createPatientApi(inventoryApi, adherenceApi, globalThis.fetch, apiRequest);
const sections = [["hoy", "Mis dosis", Bell], ["tratamientos", "Mis tratamientos", Pill], ["historial", "Mi historial", History], ["perfil", "Mi perfil", UserRound]];
const blank = { prescriptions: [], medications: [], alerts: [], records: [] };
const date = (value) => new Date(value).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const time = (value) => new Date(value).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
const stamp = (value) => `${date(value)} · ${time(value)}`;
const errorMessage = (error) => error instanceof TypeError || error.name === "TimeoutError" ? "No se pudo conectar con el servicio. Intenta nuevamente." : error.message;

function Empty({ title, icon: Icon = Pill }) {
  return <div className="pc-empty"><Icon size={30} strokeWidth={1.5} /><h3>{title}</h3></div>;
}

export default function PatientPortal({ section = "hoy" }) {
  const [people, setPeople] = useState([]);
  const [selected, setSelected] = useState("");
  const [demoData, setDemoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (demoData) return;
    const controller = new AbortController();
    setLoading(true); setError(""); setPeople([]);
    api.patients(controller.signal).then((result) => {
      if (!controller.signal.aborted) setPeople(result);
    }).catch((err) => { if (!controller.signal.aborted) setError(errorMessage(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [Boolean(demoData), retry]);

  function toggleDemo() {
    setSelected(""); setError("");
    if (demoData) { setDemoData(null); setPeople([]); setLoading(true); }
    else {
      const example = refreshDemo(createDemo());
      setDemoData(example); setPeople(example.patients); setLoading(false);
      setSelected(example.alerts[0]?.patientId || example.patients[0].id);
    }
  }
  function resetDemo() {
    resetDemoData(); setDemoData(null); setSelected(""); setError(""); setPeople([]); setLoading(true); setRetry((value) => value + 1);
  }
  const person = people.find((item) => item.id === selected);
  const active = sections.some(([id]) => id === section) ? section : "hoy";
  return <div className="patient-portal">
    <header className="pc-header">
      <a className="pc-brand" href="#paciente/hoy"><HeartPulse size={29} /><span>FarmaCare<small>ESPACIO DEL PACIENTE</small></span></a>
      <a className="pc-admin-link" href="#dashboard"><LayoutDashboard size={17} /><span>Administración</span><ArrowRight size={16} /></a>
    </header>
    <div className="pc-environment"><FlaskConical size={15} /><span>{demoMode ? "Modo demo · datos de ejemplo en este dispositivo" : demoData ? "Ejemplo ficticio · Cambios solo en esta vista" : "Prototipo de prueba · Acceso sin autenticación"}</span>
      <button onClick={demoMode ? resetDemo : toggleDemo} disabled={busy}>{demoMode ? "Restablecer datos demo" : demoData ? "Salir del ejemplo" : "Ver ejemplo"}<ArrowRight size={14} /></button>
    </div>
    <div className="pc-layout">
      <aside className="pc-sidebar">
        <label className="pc-person-label" htmlFor="pc-person">Paciente de prueba</label>
        <select id="pc-person" value={selected} disabled={loading || busy || !people.length} onChange={(event) => setSelected(event.target.value)}>
          <option value="">Seleccionar paciente</option>
          {people.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <nav aria-label="Espacio del paciente">{sections.map(([id, label, Icon]) => <a key={id} href={`#paciente/${id}`} aria-current={active === id ? "page" : undefined} className={active === id ? "active" : ""}><Icon size={20} /><span>{label}</span></a>)}</nav>
        <div className="pc-sidebar-footer"><HeartPulse size={20} /><span>Tu tratamiento,<br />día a día.</span></div>
      </aside>
      <main className="pc-main" id="patient-content">
        {loading ? <div className="pc-loading" role="status"><LoaderCircle className="spin" />Cargando pacientes…</div> : error ? <div className="pc-error" role="alert"><CircleAlert /><p>{error}</p><button className="button secondary" onClick={() => setRetry((value) => value + 1)}><RefreshCw size={16} />Reintentar</button></div> : !person ? <div className="pc-welcome">
          <span className="pc-kicker">MI ESPACIO</span><h1>Mi seguimiento</h1>
          <Empty icon={UserRound} title={people.length ? "Selecciona un paciente para comenzar" : "Todavía no hay pacientes registrados"} />
          {!people.length && <a className="button secondary" href="#patients"><ArrowLeft size={16} />Ir a pacientes</a>}
        </div> : <PatientWorkspace key={`${demoData ? "demo" : "live"}-${person.id}`} person={person} section={active} demoData={demoData} updateDemo={setDemoData} onBusy={setBusy} />}
      </main>
    </div>
  </div>;
}

// Pharmacies that stock the medications prescribed to the selected patient.
function PatientPharmacies({ medications, demoData }) {
  const [pharmacies, setPharmacies] = useState([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  useEffect(() => {
    if (demoData) { setPharmacies(demoData.pharmacies || []); setError(""); return; }
    const controller = new AbortController();
    api.pharmacies(controller.signal).then((result) => { if (!controller.signal.aborted) { setPharmacies(result); setError(""); } })
      .catch((err) => { if (!controller.signal.aborted) setError(errorMessage(err)); });
    return () => controller.abort();
  }, [demoData]);
  if (!medications.length) return null;
  const medicationId = medications.some((item) => item.id === selected) ? selected : medications[0].id;
  return <>
    {error && <p className="pharmacy-map-error" role="alert">No se pudieron cargar las farmacias: {error}</p>}
    <PharmacyMap pharmacies={pharmacies} medications={medications} medicationId={medicationId} onSelectMedication={(id) => setSelected(id || medications[0].id)} onlyAvailable />
  </>;
}

function PatientWorkspace({ person, section, demoData, updateDemo, onBusy }) {
  const [data, setData] = useState(blank);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sync, setSync] = useState(null);
  const [modal, setModal] = useState(null);
  const [notes, setNotes] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("");
  const mounted = useRef(true);
  const busyRef = useRef(false);
  const generation = useRef(0);
  const dialog = useRef(null);
  const demoRef = useRef(demoData);
  demoRef.current = demoData;
  const load = useCallback(async (signal) => {
    if (busyRef.current) return;
    const current = ++generation.current;
    setLoading(true); setError("");
    try {
      const next = demoRef.current ? scopePatient(refreshDemo(demoRef.current), person.id) : await api.load(person.id, signal);
      if (!mounted.current || current !== generation.current || signal?.aborted) return;
      setData(next); setSync(new Date());
    } catch (err) {
      if (mounted.current && current === generation.current && !signal?.aborted) setError(errorMessage(err));
    } finally {
      if (mounted.current && current === generation.current && !signal?.aborted) setLoading(false);
    }
  }, [person.id]);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    load(controller.signal);
    const interval = setInterval(() => load(controller.signal), 60000);
    return () => { mounted.current = false; generation.current++; controller.abort(); clearInterval(interval); onBusy(false); };
  }, [load, onBusy]);
  useEffect(() => { if (modal) dialog.current?.showModal(); }, [modal]);
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(timeout);
  }, [message]);

  const medication = (id) => data.medications.find((item) => item.id === id)?.name || "Medicamento no disponible";
  const rxFor = (id) => data.prescriptions.find((item) => item.id === id);
  const alerts = [...data.alerts].sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
  const taken = data.records.filter((item) => item.status === "taken").length;
  const active = data.prescriptions.filter((item) => treatmentStatus(item) === "Vigente").length;
  const future = data.prescriptions.map((rx) => ({ rx, next: nextDoseAt(rx) })).filter((item) => item.next).sort((a, b) => Date.parse(a.next) - Date.parse(b.next));
  const history = [...data.records].filter((item) => {
    const name = medication(rxFor(item.prescriptionId)?.medicationId);
    const localDay = new Date(item.scheduledAt).toLocaleDateString("en-CA");
    return (status === "all" || item.status === status) && name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) && (!day || localDay === day);
  }).sort((a, b) => Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt));

  function openDose(alert, nextStatus) {
    setModal({ alert, status: nextStatus }); setNotes(""); setSaveError("");
  }
  async function confirm(event) {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); onBusy(true); setSaveError(""); generation.current++; setLoading(false);
    try {
      let queued = false;
      let record;
      if (demoRef.current) {
        record = { id: crypto.randomUUID(), prescriptionId: modal.alert.prescriptionId, scheduledAt: modal.alert.scheduledAt, registeredAt: new Date().toISOString(), status: modal.status, notes: notes.trim() };
      } else {
        try {
          record = await api.confirm(modal.alert, modal.status, notes.trim());
        } catch (error) {
          if (demoMode || (navigator.onLine && !(error instanceof TypeError))) throw error;
          const item = await enqueueAdherence({ prescriptionId: modal.alert.prescriptionId, scheduledAt: modal.alert.scheduledAt, status: modal.status, notes: notes.trim() });
          record = { ...item, id: `offline-${item.key}`, registeredAt: item.queuedAt, pendingSync: true };
          queued = true;
          navigator.serviceWorker?.controller?.postMessage({ type: "FLUSH_OUTBOX", adherenceApi });
          navigator.serviceWorker?.ready.then((registration) => registration.sync?.register("farmacare-adherence")).catch(() => {});
        }
      }
      if (!mounted.current) return;
      if (demoRef.current) {
        const next = refreshDemo({ ...demoRef.current, records: [...demoRef.current.records, record] });
        demoRef.current = next; updateDemo(next); setData(scopePatient(next, person.id));
      } else {
        setData((previous) => ({ ...previous, records: [...previous.records, record], alerts: previous.alerts.filter((item) => !(item.prescriptionId === record.prescriptionId && item.scheduledAt === record.scheduledAt)) }));
      }
      setSync(new Date()); setModal(null); setMessage(queued ? "Sin conexión: dosis guardada en este dispositivo y pendiente de sincronizar." : record.status === "taken" ? "Dosis registrada como tomada." : "Dosis registrada como omitida.");
    } catch (err) {
      if (mounted.current) setSaveError(errorMessage(err));
    } finally {
      busyRef.current = false;
      if (mounted.current) { setBusy(false); onBusy(false); }
    }
  }

  return <>
    <div className="pc-page-heading"><div><span className="pc-kicker">{section === "hoy" ? `HOLA, ${person.name.split(" ")[0].toLocaleUpperCase()}` : "MI ESPACIO"}</span><h1>{sections.find(([id]) => id === section)?.[1]}</h1><p>{new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</p></div>
      <button className="icon-button" title="Actualizar mis datos" aria-label="Actualizar mis datos" disabled={loading || busy} onClick={() => load()}><RefreshCw size={20} className={loading ? "spin" : ""} /></button></div>
    {message && <div className="pc-success" role="status"><CheckCheck size={18} />{message}</div>}
    {loading ? <div className="pc-loading" role="status"><LoaderCircle className="spin" />Actualizando mi seguimiento…</div> : error ? <div className="pc-error" role="alert"><CircleAlert /><p>{error}</p><button className="button secondary" onClick={() => load()}><RefreshCw size={16} />Reintentar</button></div> : <>
      {section === "hoy" && <>
        <div className="pc-summary" aria-label="Resumen personal"><div><Bell size={21} /><strong>{alerts.length}</strong><span>Dosis por confirmar</span></div><div><Pill size={21} /><strong>{active}</strong><span>Tratamientos vigentes</span></div><div><CheckCheck size={21} /><strong>{taken}</strong><span>Tomas registradas</span></div></div>
        <div className="pc-daily-layout"><section className="pc-section"><div className="pc-section-heading"><h2>Pendientes de confirmar</h2><span className="pc-number">{alerts.length}</span></div>
          {alerts.length ? <div className="pc-dose-list">{alerts.map((alert) => <article className="pc-dose" key={`${alert.prescriptionId}-${alert.scheduledAt}`}><div className="pc-dose-time"><Clock3 size={16} /><strong>{time(alert.scheduledAt)}</strong><span>{date(alert.scheduledAt)}</span></div><div className="pc-dose-body"><span className="pc-status pending">Por confirmar</span><h3>{alert.medicationName}</h3><p>{alert.dose}</p><div className="pc-dose-actions"><button className="button" disabled={busy} onClick={() => openDose(alert, "taken")}><Check size={18} />La tomé</button><button className="button secondary" disabled={busy} onClick={() => openDose(alert, "ignored")}><X size={17} />No la tomé</button></div></div></article>)}</div> : <Empty icon={CheckCheck} title="Sin dosis pendientes de confirmar" />}
          <p className="pc-footnote">Última dosis pendiente de cada receta vigente.</p>
        </section><aside className="pc-next"><CalendarDays size={25} /><span className="pc-kicker">SIGUIENTE HORARIO</span>{future.length ? <><strong>{time(future[0].next)}</strong><p>{date(future[0].next)}</p><h3>{medication(future[0].rx.medicationId)}</h3><p>{future[0].rx.dose}</p></> : <h3>Sin próximos horarios</h3>}<a href="#paciente/tratamientos">Mis tratamientos<ArrowRight size={17} /></a></aside></div>
      </>}
      {section === "tratamientos" && <section className="pc-section"><div className="pc-section-heading"><h2>Mis recetas</h2><span className="pc-number">{data.prescriptions.length}</span></div>{data.prescriptions.length ? <div className="pc-treatment-list">{data.prescriptions.map((rx) => <article className="pc-treatment" key={rx.id}><div className="pc-treatment-title"><span className="pc-pill-icon"><Pill size={24} /></span><div><h3>{medication(rx.medicationId)}</h3><p>{rx.dose}</p></div><span className={`pc-status ${treatmentStatus(rx) === "Vigente" ? "taken" : ""}`}>{treatmentStatus(rx)}</span></div><dl><div><dt>Frecuencia</dt><dd>Cada {rx.frequencyHours} horas</dd></div><div><dt>Inicio</dt><dd>{stamp(rx.startDate)}</dd></div><div><dt>Fin</dt><dd>{rx.endDate ? stamp(rx.endDate) : "Sin fecha registrada"}</dd></div><div><dt>Próxima dosis programada</dt><dd>{nextDoseAt(rx) ? stamp(nextDoseAt(rx)) : "Sin próximos horarios"}</dd></div></dl></article>)}</div> : <Empty title="No tienes tratamientos registrados" />}<PatientPharmacies medications={data.medications} demoData={demoData} /></section>}
      {section === "historial" && <section className="pc-section"><div className="pc-history-filters"><label>Medicamento<input type="search" placeholder="Buscar medicamento" value={query} onChange={(e) => setQuery(e.target.value)} /></label><label>Estado<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">Todos</option><option value="taken">Tomada</option><option value="ignored">Omitida</option></select></label><label>Fecha de dosis<input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label><button className="icon-button" title="Limpiar filtros" aria-label="Limpiar filtros" onClick={() => { setQuery(""); setStatus("all"); setDay(""); }}><X size={18} /></button></div><div className="pc-section-heading"><h2>Mis registros</h2><span className="pc-number">{history.length}</span></div>{history.length ? <ol className="pc-history">{history.map((record) => <li key={record.id}><span className={`pc-history-icon ${record.status}`}>{record.status === "taken" ? <Check size={19} /> : <X size={19} />}</span><div><h3>{medication(rxFor(record.prescriptionId)?.medicationId)}</h3><p>Dosis: {stamp(record.scheduledAt)}</p><small>Registro: {stamp(record.registeredAt)}</small>{record.notes && <p className="pc-note">{record.notes}</p>}</div><span className={`pc-status ${record.status}`}>{record.status === "taken" ? "Tomada" : "Omitida"}</span></li>)}</ol> : <Empty icon={History} title={data.records.length ? "Sin registros para estos filtros" : "Aún no has registrado dosis"} />}</section>}
      {section === "perfil" && <section className="pc-profile"><div className="pc-profile-title"><span><UserRound size={32} /></span><div><h2>{person.name}</h2><p>Paciente</p></div></div><dl><div><dt>Nombre registrado</dt><dd>{person.name}</dd></div><div><dt>Contacto registrado</dt><dd>{person.contact || "Sin contacto registrado"}</dd></div><div><dt>Tratamientos registrados</dt><dd>{data.prescriptions.length}</dd></div><div><dt>Estado del acceso</dt><dd>Prueba sin autenticación</dd></div></dl><a className="pc-back" href="#paciente/hoy"><ArrowLeft size={17} />Volver a mis dosis</a></section>}
    </>}
    {sync && !error && <footer className="pc-sync">Actualizado a las {time(sync)}{demoData ? " · Datos ficticios" : ""}</footer>}
    {modal && <dialog ref={dialog} className="modal pc-dialog" aria-labelledby="pc-confirm-title" onCancel={(event) => { event.preventDefault(); if (!busyRef.current) setModal(null); }}><form onSubmit={confirm}><div className="modal-heading"><h2 id="pc-confirm-title">{modal.status === "taken" ? "Confirmar toma" : "Registrar dosis omitida"}</h2><button className="icon-button" type="button" title="Cerrar" aria-label="Cerrar" disabled={busy} onClick={() => setModal(null)}><X size={20} /></button></div><div className="pc-dialog-body"><h3>{modal.alert.medicationName}</h3><p>{modal.alert.dose} · {stamp(modal.alert.scheduledAt)}</p><label>Nota opcional<textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={3} disabled={busy} /></label>{saveError && <p className="pc-save-error" role="alert">{saveError}</p>}<div className="pc-dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setModal(null)}>Cancelar</button><button className="button" type="submit" disabled={busy}>{busy ? <LoaderCircle size={17} className="spin" /> : <Check size={17} />}Confirmar registro</button></div></div></form></dialog>}
  </>;
}
