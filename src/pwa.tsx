import { useState, useSyncExternalStore } from "react";
import { Download } from "lucide-react";

const scope = "/vacaciones-app/";
const supported = window.isSecureContext && location.pathname.startsWith(scope);
if (supported && import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register(scope + "sw.js", { scope, updateViaCache: "none" })
    .then((registration) => {
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && navigator.onLine)
          void registration.update().catch(() => {});
      });
    })
    .catch(() =>
      console.warn("No se pudo activar la instalación de Travel Buddies."),
    );
}

type Prompt = Event & { prompt(): Promise<{ outcome: string }> };
const standalone = matchMedia("(display-mode: standalone)");
const ios =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const changes = new EventTarget();
let pending: Prompt | undefined;
let installed = false;
function notify() {
  changes.dispatchEvent(new Event("change"));
}
function subscribe(update: () => void) {
  changes.addEventListener("change", update);
  return () => changes.removeEventListener("change", update);
}
function available() {
  return (
    supported &&
    !installed &&
    !standalone.matches &&
    !(navigator as Navigator & { standalone?: boolean }).standalone &&
    (!!pending || ios)
  );
}
standalone.addEventListener("change", notify);
window.addEventListener("beforeinstallprompt", (event) => {
  if (!supported) return;
  event.preventDefault();
  pending = event as Prompt;
  notify();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  pending = undefined;
  notify();
});

export function Install() {
  const visible = useSyncExternalStore(subscribe, available);
  const [help, show] = useState(false);
  if (!visible) return null;
  async function install() {
    if (!pending) return show(!help);
    const request = pending;
    pending = undefined;
    notify();
    try {
      if ((await request.prompt()).outcome === "accepted") installed = true;
    } catch {
      /* The browser may have revoked the prompt. */
    }
    notify();
  }
  return (
    <div className="install">
      <button
        type="button"
        className="line"
        onClick={install}
        aria-expanded={ios ? help : undefined}
      >
        <Download /> Instalar aplicación
      </button>
      {help && (
        <p>
          En Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». Si
          aparece «Abrir como app web», actívalo y pulsa «Añadir».
        </p>
      )}
    </div>
  );
}

function listen(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}
export function Connection() {
  const online = useSyncExternalStore(listen, () => navigator.onLine);
  return online ? null : (
    <aside role="alert">
      Sin conexión. Mantén esta pantalla abierta. Al volver la red se
      actualizarán los datos. Reintenta los cambios sin guardar.
    </aside>
  );
}
