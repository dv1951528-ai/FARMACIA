import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, Download, Wifi, WifiOff } from "lucide-react";
import { FarmaCare } from "./App.jsx";
import { adherenceApi, demoMode } from "./platform.js";
import "./pwa.css";

const fichaUrl = import.meta.env.VITE_SSR_BASE_URL
  ? `${import.meta.env.VITE_SSR_BASE_URL.replace(/\/$/, "")}/ficha/demo`
  : `${import.meta.env.BASE_URL}ficha/demo`;

function PwaShell() {
  const [screen, setScreen] = useState(() => sessionStorage.getItem("farmacare:entered") ? "app" : "splash");
  const [online, setOnline] = useState(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [updateReady, setUpdateReady] = useState(false);
  const [pushStatus, setPushStatus] = useState("");

  useEffect(() => {
    if (screen !== "splash") return undefined;
    const timer = window.setTimeout(() => setScreen("home"), 900);
    return () => window.clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    const setWorkerMode = (registration) => registration?.active?.postMessage({ type: "SET_DEMO_MODE", demoMode });
    const onOnline = () => {
      setOnline(true);
      if (!demoMode) navigator.serviceWorker?.controller?.postMessage({ type: "FLUSH_OUTBOX", adherenceApi });
    };
    const onOffline = () => setOnline(false);
    const onInstall = (event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onInstall);
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
        .then((registration) => {
          setWorkerMode(registration);
          navigator.serviceWorker.ready.then(setWorkerMode).catch(() => {});
          navigator.serviceWorker.controller?.postMessage({ type: "SET_DEMO_MODE", demoMode });
          if (registration.waiting) setUpdateReady(true);
          registration.addEventListener("updatefound", () => {
            const worker = registration.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "installed" && navigator.serviceWorker.controller) setUpdateReady(true);
            });
          });
          navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload());
        })
        .catch((error) => console.error("No se pudo registrar el Service Worker", error));
    }
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstall);
    };
  }, []);

  const enter = (hash = "") => {
    sessionStorage.setItem("farmacare:entered", "1");
    if (hash) location.hash = hash;
    setScreen("app");
  };
  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };
  const enablePush = async () => {
    if (demoMode) { setPushStatus("Web Push requiere un servidor; en modo demo las dosis pueden generar notificaciones locales."); return; }
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setPushStatus("Este navegador no admite notificaciones Push."); return;
      }
      if (Notification.permission === "denied") { setPushStatus("El permiso está bloqueado en los ajustes del navegador."); return; }
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") { setPushStatus("No se concedió el permiso de notificaciones."); return; }
      const keyResponse = await fetch(`${adherenceApi}/push/vapid-public-key`);
      if (!keyResponse.ok) throw new Error("El servidor aún no tiene Web Push configurado.");
      const { publicKey } = await keyResponse.json();
      const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const response = await fetch(`${adherenceApi}/push/subscribe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription }) });
      if (!response.ok) throw new Error("El servidor no pudo guardar la suscripción.");
      setPushStatus("Recordatorios de prueba activados en este dispositivo.");
    } catch (error) { setPushStatus(error.message); }
  };
  const activateUpdate = () => navigator.serviceWorker?.controller?.postMessage({ type: "SKIP_WAITING" });

  if (screen === "app") return <>
    <div className={`pwa-network ${online ? "is-online" : "is-offline"}`} role="status">
      {online ? <Wifi size={16} /> : <WifiOff size={16} />}{online ? "Con conexión" : "Sin conexión · datos guardados en este dispositivo"}
    </div>
    {updateReady && <div className="pwa-update" role="status">Hay una versión nueva disponible.<button onClick={activateUpdate}>Actualizar</button></div>}
    <FarmaCare />
  </>;

  return <main className={`pwa-welcome ${screen === "splash" ? "pwa-splash" : "pwa-home"}`}>
    <div className="pwa-brand" aria-label="FarmaCare"><span className="pwa-mark">F</span><span>FarmaCare</span></div>
    {screen === "splash" ? <div className="pwa-splash-copy"><p>Seguimiento farmacológico</p><span className="pwa-loader" aria-hidden="true" /></div> : <section className="pwa-home-card">
      <span className="pwa-eyebrow">TU TRATAMIENTO, A TU ALCANCE</span>
      <h1>Cuida tu salud día a día</h1>
      <p>Consulta tratamientos, registra tus dosis y encuentra farmacias cercanas. La información de demostración se ejecuta en este dispositivo.</p>
      <div className="pwa-actions"><button className="pwa-primary" onClick={() => enter("dashboard")}>Abrir administración <ArrowRight size={18} /></button><button className="pwa-secondary" onClick={() => enter("paciente/hoy")}>Entrar al espacio del paciente <ArrowRight size={18} /></button><a className="pwa-secondary" href={fichaUrl}>Abrir ficha SSR de demostración <ArrowRight size={18} /></a>{installPrompt && <button className="pwa-secondary" onClick={install}><Download size={17} /> Instalar FarmaCare</button>}<button className="pwa-secondary" onClick={enablePush} disabled={demoMode}>{demoMode ? "Web Push requiere servidor" : "Activar recordatorios de prueba"}</button></div>
      {pushStatus && <p className="pwa-push-status" role="status">{pushStatus}</p>}
      <small>{demoMode ? "Modo demo · datos de ejemplo guardados en este dispositivo. Las dosis admiten notificaciones locales." : online ? "Con conexión" : "Sin conexión"} · En iPhone/iPad: Compartir → Añadir a pantalla de inicio.</small>
    </section>}
    <footer>FarmaCare · Demo académica</footer>
  </main>;
}

createRoot(document.getElementById("root")).render(<PwaShell />);
