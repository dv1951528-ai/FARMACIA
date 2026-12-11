import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock3,
  FlaskConical,
  HeartPulse,
  History,
  LayoutDashboard,
  LoaderCircle,
  MapPin,
  Menu,
  Pencil,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createDemo, refreshDemo } from "./demo.js";
import DashboardOverview from "./components/DashboardOverview.jsx";
import PatientPortal from "./components/PatientPortal.jsx";
import PharmacyMap, { LocationPicker } from "./components/PharmacyMap.jsx";
import { demoMode, downloadCsv } from "./platform.js";
import { apiRequest, showLocalReminder } from "./apiClient.js";
import { resetDemoData } from "./demoApi.js";
import "./styles.css";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const navigation = [
  ["dashboard", "Resumen", LayoutDashboard],
  ["patients", "Pacientes", Users],
  ["medications", "Medicamentos", Pill],
  ["prescriptions", "Recetas", ClipboardList],
  ["alerts", "Dosis pendientes", Bell],
  ["history", "Historial de tomas", History],
];
const labels = {
  patients: "paciente",
  medications: "medicamento",
  prescriptions: "receta",
  pharmacies: "farmacia",
};
const emptyData = {
  patients: [],
  medications: [],
  prescriptions: [],
  pharmacies: [],
  alerts: [],
  records: [],
  reminders: [],
};
const dateTime = (date) =>
  new Date(date).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
const localDate = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const isActive = (item) =>
  !item.endDate || new Date(item.endDate) >= new Date();

const request = (service, path, method = "GET", body) => apiRequest(service, path, method, body);
function IconButton({ title, children, ...props }) {
  return (
    <button
      type="button"
      className="icon-button"
      title={title}
      aria-label={title}
      {...props}
    >
      {children}
    </button>
  );
}
function Badge({ tone = "neutral", children }) {
  return (
    <span className={`badge ${tone}`}>
      <i />
      {children}
    </span>
  );
}
function Avatar({ name, index = 0 }) {
  return <span className={`avatar color-${index % 4}`}>{initials(name)}</span>;
}
function Empty({
  icon: Icon = ClipboardList,
  title = "Todavía no hay registros",
  detail,
  action,
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={25} strokeWidth={1.5} />
      </span>
      <h3>{title}</h3>
      {detail && <p>{detail}</p>}
      {action}
    </div>
  );
}
function Modal({ title, children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div className="modal-heading">
        <h2 id="modal-title">{title}</h2>
        <IconButton title="Cerrar" onClick={close}>
          <X size={20} />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
    </label>
  );
}
function Table({ headers, rows, empty }) {
  return (
    <div className="table-section">
      {rows.length ? (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {headers.map((header, index) => (
                    <th key={index} scope="col">
                      {header || <span className="sr-only">Acciones</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{rows}</tbody>
            </table>
          </div>
          <div className="table-footer">{rows.length} {rows.length === 1 ? "registro" : "registros"}</div>
        </>
      ) : (
        <Empty
          icon={Search}
          title={empty}
          detail="Los registros aparecerán aquí cuando estén disponibles."
        />
      )}
    </div>
  );
}

function App() {
  const [page, setPage] = useState(() =>
    navigation.some(([id]) => id === location.hash.slice(1))
      ? location.hash.slice(1)
      : "dashboard",
  );
  const [data, setData] = useState(emptyData);
  const [demo, setDemo] = useState(false);
  const demoRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [toast, setToast] = useState("");
  const [mapMedication, setMapMedication] = useState("");
  const generation = useRef(0);
  const load = useCallback(async () => {
    if (demoRef.current) return;
    const current = ++generation.current;
    setRefreshing(true);
    const paths = [
      ["patients", "inventory", "/patients"],
      ["medications", "inventory", "/medications"],
      ["prescriptions", "inventory", "/prescriptions"],
      ["pharmacies", "inventory", "/pharmacies"],
      ["alerts", "adherence", "/alerts/due"],
      ["records", "adherence", "/adherence"],
    ];
    const results = await Promise.allSettled(
      paths.map(async ([, base, path]) => {
        const result = await request(base, path);
        if (!Array.isArray(result))
          throw new Error("Respuesta inesperada del servicio.");
        return result;
      }),
    );
    if (current !== generation.current || demoRef.current) return;
    const failed = results.flatMap((result, index) =>
      result.status === "rejected"
        ? [index < 4 ? "Inventario" : "Seguimiento"]
        : [],
    );
    setData((previous) =>
      Object.fromEntries(
        paths.map(([key], index) => [
          key,
          results[index].status === "fulfilled"
            ? results[index].value
            : previous[key],
        ]),
      ),
    );
    setErrors([...new Set(failed)]);
    if (!failed.length) setLastSync(new Date());
    setLoading(false);
    setRefreshing(false);
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    const navigate = () => {
      const next = location.hash.slice(1);
      setPage(navigation.some(([id]) => id === next) ? next : "dashboard");
      setSearch("");
      setFilter("all");
      setMenu(false);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  const patient = (id) => data.patients.find((item) => item.id === id);
  const medication = (id) => data.medications.find((item) => item.id === id);
  const prescription = (id) =>
    data.prescriptions.find((item) => item.id === id);
  const taken = data.records.filter(
    (record) => record.status === "taken",
  ).length;
  const adherence = data.records.length
    ? Math.round((taken / data.records.length) * 100)
    : null;
  const lowStock = data.medications.filter((item) => item.stock <= 10);
  const active = data.prescriptions.filter(isActive);
  const name = navigation.find(([id]) => id === page)?.[1];
  const normalized = (value) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const matches = (...values) =>
    normalized(values.join(" ")).includes(normalized(search));
  const records = [...data.records].sort(
    (a, b) => new Date(b.registeredAt) - new Date(a.registeredAt),
  );
  const alerts = [...data.alerts].sort(
    (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt),
  );
  const chart = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = new Date();
        date.setDate(date.getDate() - 6 + index);
        const daily = data.records.filter(
          (record) =>
            new Date(record.scheduledAt).toDateString() === date.toDateString(),
        );
        return {
          label: date
            .toLocaleDateString("es-MX", { weekday: "short" })
            .replace(".", ""),
          taken: daily.filter((record) => record.status === "taken").length,
          ignored: daily.filter((record) => record.status === "ignored").length,
        };
      }),
    [data.records],
  );
  const chartMax = Math.max(4, ...chart.map((day) => day.taken + day.ignored));
  function toggleDemo() {
    const next = !demo;
    demoRef.current = next;
    generation.current++;
    setDemo(next);
    setSearch("");
    setFilter("all");
    setErrors([]);
    setLastSync(null);
    setData(next ? createDemo() : emptyData);
    setLoading(!next);
    setRefreshing(false);
    if (!next) load();
  }
  function openForm(type, item) {
    setFormError("");
    setForm(
      item
        ? {
            ...item,
            startDate: item.startDate
              ? localDate(new Date(item.startDate))
              : "",
            endDate: item.endDate ? localDate(new Date(item.endDate)) : "",
          }
        : type === "patients"
          ? { name: "", contact: "" }
          : type === "medications"
            ? { name: "", dose: "", unit: "mg", stock: 0 }
            : type === "pharmacies"
              ? { name: "", address: "", latitude: "", longitude: "", stock: {} }
              : {
                patientId: "",
                medicationId: "",
                dose: "",
                frequencyHours: 8,
                startDate: localDate(),
                endDate: "",
              },
    );
    setModal({ type, item });
  }
  const updateField = (key) => (event) =>
    setForm((value) => ({ ...value, [key]: event.target.value }));
  function closeModal() {
    if (!busyRef.current) {
      setModal(null);
      setFormError("");
    }
  }
  async function runMutation(action, message) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    try {
      await action();
      setModal(null);
      setToast(message);
      if (!demoRef.current) await load();
    } catch (error) {
      setFormError(error.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    const { type, item } = modal;
    const payload =
      type === "patients"
        ? { name: form.name.trim(), contact: form.contact.trim() }
        : type === "medications"
          ? {
              name: form.name.trim(),
              dose: form.dose.trim(),
              unit: form.unit,
              stock: Number(form.stock),
            }
          : type === "pharmacies"
            ? {
                name: form.name.trim(),
                address: form.address.trim(),
                latitude: Number(form.latitude),
                longitude: Number(form.longitude),
                stock: Object.fromEntries(
                  data.medications
                    .map((entry) => [entry.id, Number(form.stock?.[entry.id]) || 0])
                    .filter(([, units]) => units > 0),
                ),
              }
          : {
              patientId: form.patientId,
              medicationId: form.medicationId,
              dose: form.dose.trim(),
              frequencyHours: Number(form.frequencyHours),
              startDate: new Date(form.startDate).toISOString(),
              endDate: form.endDate
                ? new Date(form.endDate).toISOString()
                : null,
            };
    if (
      type === "pharmacies" &&
      (form.latitude === "" || form.longitude === "" ||
        !Number.isFinite(payload.latitude) || !Number.isFinite(payload.longitude))
    ) {
      setFormError("Marca la ubicación de la farmacia en el mapa o escribe sus coordenadas.");
      return;
    }
    if (payload.endDate && payload.endDate < payload.startDate) {
      setFormError("La fecha de fin debe ser posterior al inicio.");
      return;
    }
    await runMutation(
      async () => {
        if (demo)
          setData((previous) =>
            refreshDemo({
              ...previous,
              [type]: item
                ? previous[type].map((entry) =>
                    entry.id === item.id ? { ...entry, ...payload } : entry,
                  )
                : [
                    ...previous[type],
                    {
                      ...payload,
                      id: crypto.randomUUID(),
                      createdAt: new Date().toISOString(),
                    },
                  ],
            }),
          );
        else
          await request(
            "inventory",
            `/${type}${item ? `/${item.id}` : ""}`,
            item ? "PUT" : "POST",
            payload,
          );
      },
      `${item ? "Cambios guardados" : "Registro creado"}${demo ? " en el ejemplo" : ""}.`,
    );
  }
  async function remove() {
    const { collection, item } = modal;
    await runMutation(async () => {
      if (demo) {
        const linked =
          collection === "patients"
            ? data.prescriptions.some((entry) => entry.patientId === item.id)
            : collection === "medications"
              ? data.prescriptions.some(
                  (entry) => entry.medicationId === item.id,
                )
              : collection === "pharmacies"
                ? false
                : data.records.some((entry) => entry.prescriptionId === item.id);
        if (linked)
          throw new Error(
            "Este registro tiene recetas o tomas asociadas y no puede eliminarse.",
          );
        setData((previous) => ({
          ...previous,
          [collection]: previous[collection].filter(
            (entry) => entry.id !== item.id,
          ),
          alerts:
            collection === "prescriptions"
              ? previous.alerts.filter(
                  (entry) => entry.prescriptionId !== item.id,
                )
              : previous.alerts,
        }));
      } else await request("inventory", `/${collection}/${item.id}`, "DELETE");
    }, "Registro eliminado.");
  }
  async function registerDose() {
    const { alert, status } = modal;
    await runMutation(async () => {
      if (demo)
        setData((previous) => ({
          ...previous,
          alerts: previous.alerts.filter(
            (item) =>
              !(
                item.prescriptionId === alert.prescriptionId &&
                item.scheduledAt === alert.scheduledAt
              ),
          ),
          records: [
            ...previous.records,
            {
              id: crypto.randomUUID(),
              prescriptionId: alert.prescriptionId,
              scheduledAt: alert.scheduledAt,
              registeredAt: new Date().toISOString(),
              status,
            },
          ],
        }));
      else
        await request("adherence", "/adherence", "POST", {
          prescriptionId: alert.prescriptionId,
          scheduledAt: alert.scheduledAt,
          status,
        });
    }, "Toma registrada.");
  }
  async function sendReminder(alert) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    try {
      if (demo) {
        const reminder = {
          id: crypto.randomUUID(),
          prescriptionId: alert.prescriptionId,
          patientId: alert.patientId,
          scheduledAt: alert.scheduledAt,
          channel: "prototipo",
          recipient: alert.patientContact || "",
          sentAt: new Date().toISOString(),
        };
        setData((previous) =>
          refreshDemo({
            ...previous,
            reminders: [...(previous.reminders || []), reminder],
          }),
        );
      } else {
        await request("adherence", "/reminders", "POST", {
          prescriptionId: alert.prescriptionId,
          scheduledAt: alert.scheduledAt,
        });
        let localNotification = false;
        if (demoMode) {
          localNotification = await showLocalReminder(alert);
        }
        await load();
        setToast(demoMode
          ? localNotification ? `Notificación local mostrada para ${alert.patientName}.` : "Recordatorio demo guardado en este dispositivo."
          : `Recordatorio enviado a ${alert.patientName}.`);
      }
      if (demo) setToast(`Recordatorio enviado a ${alert.patientName} en el ejemplo.`);
    } catch (error) {
      setToast(error.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function rowActions(collection, item) {
    return (
      <div className="row-actions">
        <IconButton
          title={`Editar ${labels[collection]}`}
          onClick={() => openForm(collection, item)}
        >
          <Pencil size={16} />
        </IconButton>
        <IconButton
          title={`Eliminar ${labels[collection]}`}
          onClick={() => {
            setFormError("");
            setModal({ type: "delete", collection, item });
          }}
        >
          <Trash2 size={16} />
        </IconButton>
      </div>
    );
  }
  function alertRows(items) {
    return items.length ? (
      <div className="dose-list">
        {items.map((alert) => (
          <div
            className="dose-row"
            key={`${alert.prescriptionId}-${alert.scheduledAt}`}
          >
            <div className="dose-icon">
              <Pill size={20} />
            </div>
            <div className="dose-info">
              <strong>{alert.medicationName}</strong>
              <span>
                {alert.patientName} · {alert.dose}
              </span>
              <small>
                <Clock3 size={12} />
                {dateTime(alert.scheduledAt)}
              </small>
              {alert.lastReminderAt && (
                <small>
                  <Bell size={12} />
                  Último recordatorio {dateTime(alert.lastReminderAt)}
                  {alert.reminderCount > 1 ? ` · ${alert.reminderCount} avisos` : ""}
                </small>
              )}
            </div>
            <div className="dose-actions">
              <button
                className="button small secondary"
                disabled={busy}
                onClick={() => sendReminder(alert)}
              >
                <Send size={15} />
                Recordar
              </button>
              {["ignored", "taken"].map((status) => (
                <button
                  key={status}
                  className={`button small ${status === "ignored" ? "secondary" : ""}`}
                  onClick={() => {
                    setFormError("");
                    setModal({ type: "dose", alert, status });
                  }}
                >
                  {status === "taken" && <Check size={15} />}
                  {status === "taken" ? "Tomada" : "Omitida"}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <Empty
        icon={CheckCheck}
        title="Sin dosis pendientes"
        detail="No hay dosis por confirmar en este momento."
      />
    );
  }
  const filteredRecords = records.filter((record) => {
    const rx = prescription(record.prescriptionId);
    return (
      (filter === "all" || record.status === filter) &&
      matches(patient(rx?.patientId)?.name, medication(rx?.medicationId)?.name)
    );
  });
  function exportHistory() {
    const cell = (value) =>
      `"${String(value ?? "")
        .replace(/^[=+@\-]/, "'$&")
        .replace(/"/g, '""')}"`;
    const rows = [
      ["Paciente", "Medicamento", "Dosis programada", "Registro", "Estado"],
      ...filteredRecords.map((record) => {
        const rx = prescription(record.prescriptionId);
        return [
          patient(rx?.patientId)?.name,
          medication(rx?.medicationId)?.name,
          record.scheduledAt,
          record.registeredAt,
          record.status === "taken" ? "Tomada" : "Omitida",
        ];
      }),
    ];
    downloadCsv(`historial${demo ? "-ejemplo" : ""}.csv`,
      "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n"));
  }
  return (
    <div className="app-shell">
      {menu && <div className="nav-backdrop" onClick={() => setMenu(false)} />}
      <aside id="main-navigation" className={`sidebar ${menu ? "open" : ""}`}>
        <div className="sidebar-mobile-close"><IconButton title="Cerrar menú" onClick={() => setMenu(false)}><X size={20} /></IconButton></div>
        <a className="brand" href="#dashboard">
          <span className="brand-mark">
            <HeartPulse size={27} />
          </span>
          <span>
            FarmaCare<small>GESTIÓN FARMACÉUTICA</small>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-icon">
            <Plus size={18} />
          </span>
          <div>
            <strong>Centro de atención</strong>
            <small>Panel de seguimiento</small>
          </div>
          <ShieldCheck size={16} />
        </div>
        <nav aria-label="Navegación principal">
          <p className="nav-label">VISIÓN GENERAL</p>
          {navigation.map(([id, label, Icon]) => (
            <React.Fragment key={id}>
              {id === "medications" && <p className="nav-label operations-label">OPERACIONES</p>}
              <a href={`#${id}`} className={page === id ? "active" : ""} aria-current={page === id ? "page" : undefined}>
                <Icon size={20} strokeWidth={1.6} /><span>{label}</span>
                {id === "alerts" && data.alerts.length > 0 && <b>{data.alerts.length}</b>}
                {page === id && <span className="nav-active-dot" aria-hidden="true" />}
              </a>
            </React.Fragment>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a className="portal-switch" href="#paciente/hoy"><HeartPulse size={19} />Espacio del paciente<ArrowRight size={16} /></a>
          <p className="nav-label">SISTEMA</p>
          <div className="connection">
            <span
              className={`connection-dot ${errors.length ? "offline" : ""}`}
            />
            <div>
              <strong>
                {demoMode
                  ? "Modo demo"
                  : demo
                  ? "Vista de ejemplo"
                  : errors.length
                    ? "Conexión incompleta"
                    : loading
                      ? "Conectando…"
                      : "Servicios conectados"}
              </strong>
              <small>
                {demoMode
                  ? "Datos locales de ejemplo"
                  : demo
                  ? "Datos ficticios, sin guardar"
                  : lastSync
                    ? `Actualizado ${lastSync.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`
                    : "Esperando sincronización"}
              </small>
            </div>
          </div>
          <div className="sidebar-signature">
            <Activity size={17} />
            <span>Cada dosis cuenta.</span>
            <IconButton title="Sincronizar seguimiento" onClick={load} disabled={refreshing || demo}><RefreshCw size={16} className={refreshing ? "spin" : ""} /></IconButton>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <span className="mobile-menu">
              <IconButton title="Abrir menú" aria-expanded={menu} aria-controls="main-navigation" onClick={() => setMenu(!menu)}>
                <Menu size={21} />
              </IconButton>
            </span>
            <span>Centro de atención</span>
            <ChevronRight size={14} />
            <strong>{name}</strong>
          </div>
          <div className="topbar-actions">
            <span className="today">
              {new Date().toLocaleDateString("es-MX", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <IconButton
              title="Actualizar datos"
              onClick={load}
              disabled={refreshing || demo}
            >
              <RefreshCw size={17} className={refreshing ? "spin" : ""} />
            </IconButton>
            <a
              className="notification-button"
              href="#alerts"
              aria-label="Ver dosis pendientes"
            >
              <Bell size={19} />
              {data.alerts.length > 0 && <i />}
            </a>
            <span className="profile-mark" title="Centro de atención">
              <ShieldCheck size={19} />
            </span>
          </div>
        </header>
        <main className="content">
      {demo && (
            <div className="demo-banner">
              <FlaskConical size={17} />
              <span>
                Vista de ejemplo. Los pacientes y registros son ficticios.
              </span>
              <button onClick={toggleDemo}>
                Volver a mis datos <ArrowRight size={15} />
              </button>
            </div>
          )}
      {demoMode && (
        <div className="demo-status" role="status">
          <FlaskConical size={16} />
          <span>Modo demo · datos de ejemplo en este dispositivo</span>
          <button onClick={() => { resetDemoData(); load(); setToast("Datos demo restablecidos."); }}>
            Restablecer datos demo
          </button>
        </div>
      )}
      {!demoMode && errors.length > 0 && (
            <div className="error-banner" role="alert">
              <CircleAlert size={19} />
              <span>
                <strong>{errors.join(" y ")} sin conexión.</strong> Los datos
                pueden estar desactualizados.
              </span>
              <button onClick={load}>Reintentar</button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {page === "dashboard"
                  ? "CUIDADO CON CONTINUIDAD"
                  : "CENTRO DE ATENCIÓN"}
              </p>
              <h1>{page === "dashboard" ? "Resumen de seguimiento" : name}</h1>
              <p className="page-description">
                {
                  {
                    dashboard:
                      "Una visión clara de tus pacientes y sus tratamientos.",
                    patients: "Personas y contactos bajo seguimiento.",
                    medications:
                      "Catálogo de medicamentos y existencias disponibles.",
                    prescriptions:
                      "Indicaciones y horarios de cada tratamiento.",
                    alerts: "Dosis programadas que esperan confirmación.",
                    history: "Trazabilidad de las dosis tomadas y omitidas.",
                  }[page]
                }
              </p>
            </div>
            <div className="heading-actions">
              {page === "dashboard" && !demoMode && (
                <>
                  <button className="button secondary" onClick={toggleDemo}>
                    <FlaskConical size={16} />
                    {demo ? "Mis datos" : "Ver ejemplo"}
                  </button>
                  <button
                    className="button"
                    onClick={() => openForm("prescriptions")}
                  >
                    <Plus size={17} />
                    Nueva receta
                  </button>
                </>
              )}
              {labels[page] && (
                <button className="button" onClick={() => openForm(page)}>
                  <Plus size={17} />
                  {page === "prescriptions"
                    ? "Nueva receta"
                    : `Nuevo ${labels[page]}`}
                </button>
              )}
              {page === "history" && (
                <button
                  className="button secondary"
                  onClick={exportHistory}
                  disabled={!filteredRecords.length}
                >
                  <ArrowDownToLine size={17} />
                  Exportar CSV
                </button>
              )}
            </div>
          </div>
          {loading ? (
            <div className="loading-state" role="status">
              <LoaderCircle className="spin" size={26} />
              <p>Cargando seguimiento…</p>
            </div>
          ) : (
            <>
              {page === "dashboard" && (
                <>
                  <DashboardOverview
                    adherence={adherence}
                    taken={taken}
                    recordCount={data.records.length}
                    patientCount={data.patients.length}
                    activeCount={active.length}
                    prescriptionCount={data.prescriptions.length}
                    alerts={data.alerts}
                    lowStock={lowStock}
                    chart={chart}
                    chartMax={chartMax}
                    openPatient={() => openForm("patients")}
                  />
                  <div className="followup-grid">
                  <section className="section-block">
                    <div className="section-heading">
                      <div className="inline-title">
                        <h2>Próximas confirmaciones</h2>
                        <span className="count">{data.alerts.length}</span>
                      </div>
                      <a className="text-link" href="#alerts">
                        Ver todas <ArrowRight size={15} />
                      </a>
                    </div>
                    {alertRows(alerts.slice(0, 3))}
                  </section>
                  <section className="section-block">
                    <div className="section-heading">
                      <h2>Pacientes en seguimiento</h2>
                      <a className="text-link" href="#patients">
                        Ver pacientes <ArrowRight size={15} />
                      </a>
                    </div>
                    {data.patients.length ? (
                      <div className="patient-strip">
                        {data.patients.slice(0, 4).map((item, index) => (
                          <button
                            key={item.id}
                            className="patient-preview"
                            onClick={() => setModal({ type: "detail", item })}
                          >
                            <Avatar name={item.name} index={index} />
                            <span>
                              <strong>{item.name}</strong>
                              <small>
                                {plural(
                                  active.filter((rx) => rx.patientId === item.id).length,
                                  "receta vigente",
                                  "recetas vigentes",
                                )}
                              </small>
                            </span>
                            <ChevronRight size={16} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Empty
                        icon={Users}
                        title="Aún no hay pacientes"
                        action={
                          <button
                            className="button secondary small"
                            onClick={() => openForm("patients")}
                          >
                            <Plus size={15} />
                            Registrar paciente
                          </button>
                        }
                      />
                    )}
                  </section>
                  </div>
                </>
              )}
              {page !== "dashboard" && (
                <>
                  <div className="table-toolbar">
                    <label className="search-field">
                      <Search size={18} />
                      <input
                        aria-label={`Buscar en ${name}`}
                        placeholder={
                          page === "history" || page === "alerts"
                            ? "Buscar paciente o medicamento…"
                            : `Buscar ${name.toLowerCase()}…`
                        }
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                      />
                      {search && (
                        <IconButton
                          title="Limpiar búsqueda"
                          onClick={() => setSearch("")}
                        >
                          <X size={14} />
                        </IconButton>
                      )}
                    </label>
                    {["medications", "prescriptions", "history"].includes(
                      page,
                    ) && (
                      <select
                        aria-label="Filtrar registros"
                        value={filter}
                        onChange={(event) => setFilter(event.target.value)}
                      >
                        <option value="all">Todos los registros</option>
                        {page === "medications" ? (
                          <>
                            <option value="low">Existencias bajas</option>
                            <option value="available">Con existencias</option>
                          </>
                        ) : page === "prescriptions" ? (
                          <>
                            <option value="active">Vigentes</option>
                            <option value="ended">Finalizadas</option>
                          </>
                        ) : (
                          <>
                            <option value="taken">Tomadas</option>
                            <option value="ignored">Omitidas</option>
                          </>
                        )}
                      </select>
                    )}
                  </div>
                  {page === "patients" && (
                    <Table
                      headers={[
                        "Paciente",
                        "Contacto",
                        "Recetas vigentes",
                        "Seguimiento",
                        "",
                      ]}
                      empty="No se encontraron pacientes"
                      rows={data.patients
                        .filter((item) => matches(item.name, item.contact))
                        .map((item, index) => (
                          <tr key={item.id}>
                            <td>
                              <button
                                className="person-cell"
                                onClick={() =>
                                  setModal({ type: "detail", item })
                                }
                              >
                                <Avatar name={item.name} index={index} />
                                <span>
                                  <strong>{item.name}</strong>
                                  <small>
                                    #{item.id.slice(-8).toUpperCase()}
                                  </small>
                                </span>
                              </button>
                            </td>
                            <td>{item.contact}</td>
                            <td>
                              {plural(
                                active.filter((rx) => rx.patientId === item.id).length,
                                "receta",
                                "recetas",
                              )}
                            </td>
                            <td>
                              <Badge
                                tone={
                                  data.alerts.some(
                                    (alert) => alert.patientId === item.id,
                                  )
                                    ? "warning"
                                    : "success"
                                }
                              >
                                {data.alerts.some(
                                  (alert) => alert.patientId === item.id,
                                )
                                  ? "Dosis pendiente"
                                  : "Sin pendientes"}
                              </Badge>
                            </td>
                            <td>{rowActions("patients", item)}</td>
                          </tr>
                        ))}
                    />
                  )}
                  {page === "medications" && (
                    <Table
                      headers={[
                        "Medicamento",
                        "Presentación",
                        "Existencias",
                        "Estado",
                        "",
                      ]}
                      empty="No se encontraron medicamentos"
                      rows={data.medications
                        .filter(
                          (item) =>
                            matches(item.name, item.dose) &&
                            (filter === "all" ||
                              (filter === "low"
                                ? item.stock <= 10
                                : item.stock > 0)),
                        )
                        .map((item) => (
                          <tr key={item.id}>
                            <td>
                              <div className="medicine-cell">
                                <span>
                                  <Pill size={19} />
                                </span>
                                <strong>{item.name}</strong>
                              </div>
                            </td>
                            <td>
                              {item.dose} {item.unit}
                            </td>
                            <td>
                              <strong>{item.stock}</strong>{" "}
                              <span className="muted">unidades</span>
                            </td>
                            <td>
                              <Badge
                                tone={
                                  item.stock === 0
                                    ? "danger"
                                    : item.stock <= 10
                                      ? "warning"
                                      : "success"
                                }
                              >
                                {item.stock === 0
                                  ? "Agotado"
                                  : item.stock <= 10
                                    ? "Stock bajo"
                                    : "Disponible"}
                              </Badge>
                            </td>
                            <td>
                              <div className="row-actions">
                                <IconButton
                                  title="Ver farmacias con este medicamento"
                                  onClick={() => {
                                    setMapMedication(item.id);
                                    document
                                      .getElementById("pharmacy-map")
                                      ?.scrollIntoView({ behavior: "smooth" });
                                  }}
                                >
                                  <MapPin size={16} />
                                </IconButton>
                                {rowActions("medications", item)}
                              </div>
                            </td>
                          </tr>
                        ))}
                    />
                  )}
                  {page === "medications" && (
                    <div id="pharmacy-map">
                      <PharmacyMap
                        pharmacies={data.pharmacies}
                        medications={data.medications}
                        medicationId={
                          data.medications.some((item) => item.id === mapMedication)
                            ? mapMedication
                            : ""
                        }
                        onSelectMedication={setMapMedication}
                        onAdd={() => openForm("pharmacies")}
                        onEdit={(item) => openForm("pharmacies", item)}
                        onDelete={(item) => {
                          setFormError("");
                          setModal({ type: "delete", collection: "pharmacies", item });
                        }}
                      />
                    </div>
                  )}
                  {page === "prescriptions" && (
                    <Table
                      headers={[
                        "Paciente",
                        "Medicamento / dosis",
                        "Frecuencia",
                        "Inicio",
                        "Estado",
                        "",
                      ]}
                      empty="No se encontraron recetas"
                      rows={data.prescriptions
                        .filter(
                          (item) =>
                            matches(
                              patient(item.patientId)?.name,
                              medication(item.medicationId)?.name,
                            ) &&
                            (filter === "all" ||
                              (filter === "active"
                                ? isActive(item)
                                : !isActive(item))),
                        )
                        .map((item) => (
                          <tr key={item.id}>
                            <td>
                              <strong>
                                {patient(item.patientId)?.name ||
                                  "Paciente no disponible"}
                              </strong>
                            </td>
                            <td>
                              <div className="stack-cell">
                                <strong>
                                  {medication(item.medicationId)?.name ||
                                    "Medicamento no disponible"}
                                </strong>
                                <small>{item.dose}</small>
                              </div>
                            </td>
                            <td>Cada {item.frequencyHours} h</td>
                            <td>{dateTime(item.startDate)}</td>
                            <td>
                              <Badge
                                tone={isActive(item) ? "success" : "neutral"}
                              >
                                {isActive(item) ? "Vigente" : "Finalizada"}
                              </Badge>
                            </td>
                            <td>{rowActions("prescriptions", item)}</td>
                          </tr>
                        ))}
                    />
                  )}
                  {page === "alerts" &&
                    alertRows(
                      alerts.filter((alert) =>
                        matches(alert.patientName, alert.medicationName),
                      ),
                    )}
                  {page === "history" && (
                    <Table
                      headers={[
                        "Paciente",
                        "Medicamento",
                        "Programada",
                        "Registrada",
                        "Estado",
                      ]}
                      empty="No se encontraron tomas registradas"
                      rows={filteredRecords.map((record) => {
                        const rx = prescription(record.prescriptionId);
                        return (
                          <tr key={record.id}>
                            <td>
                              <strong>
                                {patient(rx?.patientId)?.name ||
                                  "Paciente no disponible"}
                              </strong>
                            </td>
                            <td>
                              {medication(rx?.medicationId)?.name ||
                                "Medicamento no disponible"}
                            </td>
                            <td>{dateTime(record.scheduledAt)}</td>
                            <td>{dateTime(record.registeredAt)}</td>
                            <td>
                              <Badge
                                tone={
                                  record.status === "taken"
                                    ? "success"
                                    : "warning"
                                }
                              >
                                {record.status === "taken"
                                  ? "Tomada"
                                  : "Omitida"}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    />
                  )}
                </>
              )}
            </>
          )}
          <footer>
            <span>
              <HeartPulse size={14} />
              FarmaCare
            </span>
            <span>Trazabilidad y adherencia farmacológica</span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCheck size={18} />
          {toast}
          <IconButton title="Cerrar aviso" onClick={() => setToast("")}>
            <X size={16} />
          </IconButton>
        </div>
      )}
      {modal && (
        <Modal
          title={
            modal.type === "delete"
              ? `Eliminar ${labels[modal.collection]}`
              : modal.type === "dose"
                ? "Confirmar registro de dosis"
                : modal.type === "detail"
                  ? "Ficha del paciente"
                  : `${modal.item ? "Editar" : ["prescriptions", "pharmacies"].includes(modal.type) ? "Nueva" : "Nuevo"} ${labels[modal.type]}`
          }
          close={closeModal}
        >
          {formError && (
            <div className="form-error" role="alert">
              <CircleAlert size={17} />
              {formError}
            </div>
          )}
          {labels[modal.type] && (
            <form onSubmit={save}>
              <div className="form-body">
                {modal.type === "patients" && (
                  <>
                    <Field
                      label="Nombre completo"
                      autoFocus
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={updateField("name")}
                      placeholder="Nombre y apellidos"
                    />
                    <Field
                      label="Teléfono o correo de contacto"
                      required
                      maxLength={160}
                      value={form.contact}
                      onChange={updateField("contact")}
                      placeholder="Contacto del paciente o cuidador"
                    />
                  </>
                )}
                {modal.type === "medications" && (
                  <>
                    <Field
                      label="Nombre del medicamento"
                      autoFocus
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={updateField("name")}
                      placeholder="Nombre genérico o comercial"
                    />
                    <div className="form-columns">
                      <Field
                        label="Concentración"
                        required
                        value={form.dose}
                        onChange={updateField("dose")}
                        placeholder="Ej. 500"
                      />
                      <Field label="Unidad">
                        <select
                          value={form.unit}
                          onChange={updateField("unit")}
                        >
                          {["mg", "g", "mcg", "ml", "UI", "%"].map((unit) => (
                            <option key={unit}>{unit}</option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <Field
                      label="Existencias (unidades)"
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.stock}
                      onChange={updateField("stock")}
                    />
                  </>
                )}
                {modal.type === "pharmacies" && (
                  <>
                    <Field
                      label="Nombre de la farmacia"
                      autoFocus
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={updateField("name")}
                      placeholder="Ej. Farmacia Centro"
                    />
                    <Field
                      label="Dirección"
                      required
                      maxLength={200}
                      value={form.address}
                      onChange={updateField("address")}
                      placeholder="Calle, número, colonia y ciudad"
                    />
                    <LocationPicker
                      latitude={form.latitude}
                      longitude={form.longitude}
                      nearby={data.pharmacies}
                      onPick={(latitude, longitude) =>
                        setForm((value) => ({
                          ...value,
                          latitude: latitude.toFixed(6),
                          longitude: longitude.toFixed(6),
                        }))
                      }
                    />
                    <div className="form-columns">
                      <Field
                        label="Latitud"
                        type="number"
                        step="any"
                        min="-90"
                        max="90"
                        required
                        value={form.latitude}
                        onChange={updateField("latitude")}
                      />
                      <Field
                        label="Longitud"
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        required
                        value={form.longitude}
                        onChange={updateField("longitude")}
                      />
                    </div>
                    <fieldset className="stock-fieldset">
                      <legend>Existencias por medicamento (unidades)</legend>
                      {data.medications.length ? (
                        data.medications.map((entry) => (
                          <Field
                            key={entry.id}
                            label={`${entry.name} ${entry.dose} ${entry.unit}`}
                            type="number"
                            min="0"
                            step="1"
                            value={form.stock?.[entry.id] ?? 0}
                            onChange={(event) =>
                              setForm((value) => ({
                                ...value,
                                stock: { ...value.stock, [entry.id]: event.target.value },
                              }))
                            }
                          />
                        ))
                      ) : (
                        <p className="muted">Registra medicamentos para indicar sus existencias.</p>
                      )}
                    </fieldset>
                  </>
                )}
                {modal.type === "prescriptions" && (
                  <>
                    {(!data.patients.length || !data.medications.length) && (
                      <p className="form-notice">
                        Necesitas registrar un paciente y un medicamento antes
                        de crear una receta.
                      </p>
                    )}
                    <Field label="Paciente">
                      <select
                        autoFocus
                        required
                        value={form.patientId}
                        onChange={updateField("patientId")}
                      >
                        <option value="">Selecciona un paciente</option>
                        {data.patients.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Medicamento">
                      <select
                        required
                        value={form.medicationId}
                        onChange={updateField("medicationId")}
                      >
                        <option value="">Selecciona un medicamento</option>
                        {data.medications.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} · {item.dose} {item.unit}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="form-columns">
                      <Field
                        label="Dosis prescrita"
                        required
                        value={form.dose}
                        onChange={updateField("dose")}
                        placeholder="Indicación de la receta"
                      />
                      <Field
                        label="Intervalo (horas)"
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={form.frequencyHours}
                        onChange={updateField("frequencyHours")}
                      />
                    </div>
                    <Field
                      label="Fecha y hora de inicio"
                      type="datetime-local"
                      required
                      value={form.startDate}
                      onChange={updateField("startDate")}
                    />
                    <Field
                      label="Fecha de fin (opcional)"
                      type="datetime-local"
                      min={form.startDate}
                      value={form.endDate}
                      onChange={updateField("endDate")}
                    />
                  </>
                )}
              </div>
              <div className="modal-actions">
                <button
                  className="button secondary"
                  type="button"
                  onClick={closeModal}
                  disabled={busy}
                >
                  Cancelar
                </button>
                <button
                  className="button"
                  type="submit"
                  disabled={
                    busy ||
                    (modal.type === "prescriptions" &&
                      (!data.patients.length || !data.medications.length))
                  }
                >
                  {busy ? (
                    <LoaderCircle className="spin" size={17} />
                  ) : (
                    <Check size={17} />
                  )}
                  Guardar {labels[modal.type]}
                </button>
              </div>
            </form>
          )}
          {modal.type === "delete" && (
            <>
              <div className="form-body">
                <p>
                  Se eliminará{" "}
                  <strong>{modal.item.name || "esta receta"}</strong>. Esta
                  acción no se puede deshacer.
                </p>
              </div>
              <div className="modal-actions">
                <button
                  className="button secondary"
                  onClick={closeModal}
                  disabled={busy}
                >
                  Cancelar
                </button>
                <button
                  className="button danger-button"
                  onClick={remove}
                  disabled={busy}
                >
                  <Trash2 size={16} />
                  Eliminar
                </button>
              </div>
            </>
          )}
          {modal.type === "dose" && (
            <>
              <div className="form-body">
                <div className="confirmation-dose">
                  <Pill size={26} />
                  <h3>{modal.alert.medicationName}</h3>
                  <p>{modal.alert.patientName}</p>
                  <p>
                    {modal.alert.dose} · {dateTime(modal.alert.scheduledAt)}
                  </p>
                </div>
                <p>
                  La dosis quedará registrada como{" "}
                  <strong>
                    {modal.status === "taken" ? "tomada" : "omitida"}
                  </strong>
                  .
                </p>
              </div>
              <div className="modal-actions">
                <button
                  className="button secondary"
                  onClick={closeModal}
                  disabled={busy}
                >
                  Cancelar
                </button>
                <button
                  className="button"
                  onClick={registerDose}
                  disabled={busy}
                >
                  <Check size={16} />
                  Confirmar registro
                </button>
              </div>
            </>
          )}
          {modal.type === "detail" && (
            <div className="form-body">
              <div className="patient-detail-heading">
                <Avatar name={modal.item.name} />
                <div>
                  <h3>{modal.item.name}</h3>
                  <p>{modal.item.contact}</p>
                </div>
              </div>
              <h3 className="detail-label">Tratamientos registrados</h3>
              {data.prescriptions
                .filter((rx) => rx.patientId === modal.item.id)
                .map((rx) => (
                  <div className="detail-prescription" key={rx.id}>
                    <Pill size={19} />
                    <div>
                      <strong>{medication(rx.medicationId)?.name}</strong>
                      <p>
                        {rx.dose} · Cada {rx.frequencyHours} h
                      </p>
                    </div>
                    <Badge tone={isActive(rx) ? "success" : "neutral"}>
                      {isActive(rx) ? "Vigente" : "Finalizada"}
                    </Badge>
                  </div>
                ))}
              {!data.prescriptions.some(
                (rx) => rx.patientId === modal.item.id,
              ) && <p className="muted">Sin tratamientos registrados.</p>}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
export function FarmaCare() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const navigate = () => setHash(location.hash);
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  return /^#paciente(?:\/|$)/.test(hash)
    ? <PatientPortal section={hash.split("/")[1]} />
    : <App />;
}
