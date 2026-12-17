import { Install } from "./pwa";
import { useState, useEffect } from "react";
import { MapPin, CloudSun, ArrowLeftRight, Clock3 } from "lucide-react";
import { type Model, type Entry, citiesOf } from "./data";
export const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const dateIn = (now: Date, timeZone: string) =>
  now.toLocaleDateString("sv-SE", { timeZone });
export const dayText = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("es", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const clock = (now: Date, timeZone: string) =>
  now.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
export const money = (n: number, unit: string) =>
  n.toLocaleString("es", { style: "currency", currency: unit });
type Rate = { rate: number; date: string };
async function request(url: string) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw Error();
  return r.json();
}
export function useRate(unit: string) {
  const [rate, set] = useState<Rate>();
  useEffect(() => {
    let live = true;
    async function update() {
      if (!unit || unit === "EUR") return;
      try {
        const r = await request(
          "https://api.frankfurter.dev/v2/rate/EUR/" + encodeURIComponent(unit),
        );
        if (live && r.rate > 0 && r.quote === unit) set(r);
      } catch {
        if (live) set(undefined);
      }
    }
    update();
    window.addEventListener("online", update);
    const timer = setInterval(update, 3600000);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("online", update);
    };
  }, [unit]);
  return unit === "EUR" ? { rate: 1, date: "EUR" } : rate;
}
type Point = { latitude: number; longitude: number };
type Weather = { daily: Record<string, string>; temp: string; stamp: string };
// Share forecast calls for days in the same city, only in memory.
const forecasts = new Map<
  string,
  { until: number; value: ReturnType<typeof request> }
>();
function forecast(url: string) {
  const cached = forecasts.get(url);
  if (cached && cached.until > Date.now()) return cached.value;
  const value = request(url).catch((error) => {
    forecasts.delete(url);
    throw error;
  });
  forecasts.set(url, { value, until: Date.now() + 25 * 60000 });
  return value;
}
function useWeather(p?: Point) {
  const [result, set] = useState<Weather>();
  const x = p?.latitude?.toFixed(2),
    y = p?.longitude?.toFixed(2);
  useEffect(() => {
    let live = true;
    set(undefined);
    if (!x || !y) return;
    async function update() {
      try {
        const w = await forecast(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            x +
            "&longitude=" +
            y +
            "&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=16",
        );
        const daily: Record<string, string> = {};
        w.daily.time.forEach((date: string, i: number) => {
          const lo = w.daily.temperature_2m_min[i],
            hi = w.daily.temperature_2m_max[i];
          if (Number.isFinite(lo) && Number.isFinite(hi))
            daily[date] = Math.round(lo) + "° / " + Math.round(hi) + "°";
        });
        if (live && Number.isFinite(w.current.temperature_2m))
          set({
            daily,
            temp: Math.round(w.current.temperature_2m) + " °C",
            stamp: new Date().toLocaleString("es", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
          });
      } catch {
        if (live) set(undefined);
      }
    }
    update();
    window.addEventListener("online", update);
    const timer = setInterval(update, 1800000);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("online", update);
    };
  }, [x, y]);
  return result;
}
function point(m: Model, city: string) {
  const p = m.rows.find(
    (r) =>
      ["place", "hotel", "activity"].includes(r.kind) &&
      r.data.city === city &&
      Number.isFinite(r.data.latitude) &&
      Number.isFinite(r.data.longitude),
  );
  return p?.data as Point | undefined;
}
export function Forecast({ day, m }: { day: Entry; m: Model }) {
  const city = citiesOf(day.data.city).at(-1) ?? "";
  const w = useWeather(point(m, city));
  const summary = w?.daily[day.data.date];
  return summary ? (
    <small title={city + " · Open-Meteo · " + w?.stamp}>{summary}</small>
  ) : (
    <small aria-label="Pronóstico no disponible">—</small>
  );
}
export function Tools({
  m,
  now,
  city,
  unit,
  rate,
}: {
  m: Model;
  now: Date;
  city: string;
  unit: string;
  rate?: Rate;
}) {
  const [gps, locate] = useState<Point>(),
    [message, msg] = useState(""),
    [open, toggle] = useState(false);
  const [amount, convert] = useState("1"),
    [reverse, flip] = useState(false);
  const w = useWeather(gps ?? point(m, city));
  const home = m.meta.origin_timezone || deviceZone,
    away = m.meta.default_timezone || m.days[0]?.data.timezone || deviceZone;
  return (
    <>
      <div className="tools">
        <span title={home}>
          <Clock3 />
          {clock(now, home)} <small>Origen</small>
        </span>
        <span title={away}>
          <b>{clock(now, away)}</b> <small>Destino</small>
        </span>
        <button
          onClick={() => toggle(!open)}
          aria-expanded={open}
          aria-label="Clima y conversor"
        >
          <CloudSun />
          {w?.temp ?? "—"}
          <ArrowLeftRight />
          {unit || "EUR"}
        </button>
      </div>
      <div className="weather">
        <span>
          {gps
            ? "GPS · " +
              gps.latitude.toFixed(2) +
              ", " +
              gps.longitude.toFixed(2)
            : "Plan · " + (city || "Sin ciudad")}
        </span>
        <button onClick={() => toggle(!open)}>
          {w ? "Open-Meteo · " + w.stamp : "Clima no disponible"}
        </button>
      </div>
      {open && (
        <section className="extras">
          <Install />
          <div>
            {home} · {away}
          </div>
          <p>
            Open-Meteo recibe coordenadas aproximadas. El pronóstico de cada día
            usa la ciudad programada de llegada.
          </p>
          <button
            className="line"
            onClick={() => {
              if (gps) {
                locate(undefined);
                return;
              }
              if (!navigator.geolocation) {
                msg("GPS no disponible");
                return;
              }
              msg("Localizando…");
              navigator.geolocation.getCurrentPosition(
                (p) => {
                  locate(p.coords);
                  msg("");
                },
                () => msg("Ubicación no disponible"),
                { timeout: 10000 },
              );
            }}
          >
            <MapPin />
            {gps ? "Volver al plan" : "Usar mi ubicación"}
          </button>{" "}
          {message}
          {unit && rate ? (
            <>
              <div className="row">
                <input
                  aria-label="Cantidad"
                  type="number"
                  min="0"
                  value={amount}
                  onChange={(e) => convert(e.target.value)}
                />
                {reverse ? unit : "EUR"}
                <button
                  aria-label="Invertir cambio"
                  onClick={() => flip(!reverse)}
                >
                  <ArrowLeftRight />
                </button>
                <strong>
                  {money(
                    Number(amount) * (reverse ? 1 / rate.rate : rate.rate),
                    reverse ? "EUR" : unit,
                  )}
                </strong>
              </div>
              <small>
                {unit === "EUR"
                  ? "Sin conversión"
                  : "Frankfurter · " +
                    rate.date +
                    " · 1 EUR = " +
                    rate.rate +
                    " " +
                    unit}
              </small>
            </>
          ) : (
            <small>Conversión no disponible · Frankfurter</small>
          )}
        </section>
      )}
    </>
  );
}
