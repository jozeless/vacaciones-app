import { createRoot } from "react-dom/client";
import { client } from "./client";
import "./style.css";

import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  LogOut,
  Plus,
  CalendarDays,
  Sun,
  BookOpen,
  Wallet,
  RefreshCw,
  X,
  ArrowRight,
  MapPin,
} from "lucide-react";
import {
  db,
  type Trip,
  type Category,
  type Entry,
  type Save,
  useModel,
  trips,
  change,
  Conflict,
  citiesOf,
  blocks,
  title,
} from "./data";
import { dateIn, dayText, deviceZone, Tools, useRate, clock } from "./services";
import { Library, Detail, NewCard, PlaceItem } from "./library";
import { Itinerary, Plan, EditSlot } from "./itinerary";
import { Budget } from "./budget";

function Login() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        setBusy(true);
        try {
          const { error } = await client!.auth.signInWithPassword({
            email: String(fields.get("email")),
            password: String(fields.get("password")),
          });
          setError(!!error);
        } catch {
          setError(true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1>Iniciar sesión</h1>
      <p>Accede a los viajes que compartes con tu familia.</p>
      <label>
        Correo electrónico
        <input name="email" autoComplete="email" required type="email" />
      </label>
      <label>
        Contraseña
        <input
          name="password"
          autoComplete="current-password"
          required
          type="password"
        />
      </label>
      {error && (
        <p role="alert">
          No se pudo iniciar sesión. Revisa tus datos y la conexión.
        </p>
      )}
      <button disabled={busy || !client}>
        {busy ? "Conectando…" : "Entrar →"}
      </button>
      {!client && (
        <aside>
          Para activar el acceso, configura la URL y la clave pública de
          Supabase en .env.local.
        </aside>
      )}
    </form>
  );
}
function Sheet({
  children,
  close,
  busy = false,
}: {
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <button
        className="close"
        disabled={busy}
        aria-label="Cerrar"
        onClick={close}
      >
        <X />
      </button>
      {children}
    </dialog>
  );
}
function NewTrip({ done }: { done: (id: string) => void }) {
  const [pending, set] = useState(false),
    [error, fail] = useState(false);
  const [request] = useState(() => crypto.randomUUID());
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        set(true);
        try {
          const f = new FormData(e.currentTarget);
          const { data, error } = await db.rpc("vac_create_trip", {
            request_id: request,
            trip_name: f.get("name"),
            origin_zone: deviceZone,
            destination_zone: f.get("zone"),
            currency: f.get("currency"),
          });
          if (error || !data) throw error;
          done(data);
        } catch {
          fail(true);
        } finally {
          set(false);
        }
      }}
    >
      <h2>Nuevo viaje</h2>
      <p>
        El creador será el primer miembro. Requiere la función opcional
        vac_create_trip habilitada por el administrador.
      </p>
      <label>
        Nombre
        <input name="name" required maxLength={100} />
      </label>
      <label>
        Zona horaria del destino
        <select name="zone" defaultValue={deviceZone}>
          {[
            ...new Set([deviceZone, ...Intl.supportedValuesOf("timeZone")]),
          ].map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      <label>
        Moneda local
        <select name="currency" defaultValue="EUR">
          {Intl.supportedValuesOf("currency").map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert">
          No se pudo crear. Comprueba la conexión y la habilitación de la
          función vac_create_trip.
        </p>
      )}
      <button disabled={pending} className="primary">
        Crear viaje
      </button>
    </form>
  );
}
const tabs = ["Hoy", "Itinerario", "Bibliotecas", "Budget"];
type Modal =
  | { type: "edit" | "detail"; item: Entry }
  | { type: "place"; item: Entry; day?: Entry; block?: string }
  | { type: "pick"; day: Entry; block: string }
  | { type: "new"; kind: Category }
  | { type: "day" };
function Workspace({ id, header }: { id: string; header: ReactNode }) {
  const { model: m, error, refresh } = useModel(id);
  const [online, connect] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => connect(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const [now, tick] = useState(new Date()),
    [tab, setTab] = useState(0),
    [expanded, expand] = useState(""),
    [modal, open] = useState<Modal>(),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState<Save>(),
    [conflict, warn] = useState(false);
  const saving = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  const unit = m?.meta.default_currency || "";
  const rate = useRate(unit);
  async function run(task: Save) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setRetry(undefined);
    warn(false);
    try {
      if (!navigator.onLine) throw Error();
      await task();
      open(undefined);
      await refresh();
    } catch (e) {
      if (e instanceof Conflict) {
        warn(true);
        await refresh();
      } else setRetry(() => task);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const close = () => {
    open(undefined);
    setRetry(undefined);
    warn(false);
  };
  const notice = busy ? (
    <p role="status">Guardando…</p>
  ) : retry ? (
    <aside role="alert">
      No se pudo guardar. <button onClick={() => run(retry)}>Reintentar</button>
      <button onClick={close}>Cancelar</button>
    </aside>
  ) : conflict ? (
    <aside role="alert">
      Hay cambios de otra sesión. Revisa la versión actual.{" "}
      <button onClick={close}>Aceptar</button>
    </aside>
  ) : null;
  if (!m)
    return (
      <>
        <header>{header}</header>
        <main>
          {error ? (
            <button onClick={refresh}>Error de conexión · Reintentar</button>
          ) : (
            "Cargando viaje…"
          )}
        </main>
      </>
    );
  const origin = m.meta.origin_timezone || deviceZone;
  const destination =
    m.meta.default_timezone || m.days[0]?.data.timezone || deviceZone;
  const first = m.days[0],
    last = m.days.at(-1);
  // For a return flight, switch to its arrival zone after landing.
  const flights = m
    .all("flight")
    .filter((f) => f.data.status === "confirmed" && f.data.arrival_local)
    .sort(
      (a, b) =>
        Date.parse(b.data.arrival_local) - Date.parse(a.data.arrival_local),
    );
  const returned =
    flights[0]?.data.destination_timezone === origin &&
    Date.parse(flights[0].data.arrival_local) <= now.getTime();
  const zone =
    returned ||
    (first?.data.timezone === origin && dateIn(now, origin) <= first.data.date)
      ? origin
      : destination;
  const date = dateIn(now, zone);
  const today = m.days.find((d) => d.data.date === date);
  const before = first && date < first.data.date,
    after = last && date > last.data.date;
  const focus = today ?? m.days.find((d) => d.data.date > date) ?? last;
  const route = citiesOf(focus?.data.city);
  const city =
    before || (today === first && zone === origin && !returned)
      ? (route[0] ?? "")
      : (route.at(-1) ?? "");
  const actions = {
    m,
    show: (item: Entry) => open({ type: "detail", item }),
    edit: (item: Entry) => open({ type: "edit", item }),
    add: (day: Entry, block: string) => open({ type: "pick", day, block }),
  };
  function navigate(i: number, day = "") {
    setTab(i);
    expand(day);
    window.scrollTo(0, 0);
  }
  const upcoming = m.days
    .filter((d) => d.data.date >= date)
    .flatMap((d) =>
      Object.keys(blocks).flatMap((b) => m.plan(d, b).map((s) => ({ d, s }))),
    )
    .filter(
      ({ d, s }) =>
        s.data.start &&
        (d !== today ||
          s.data.start > clock(now, s.data.timezone || d.data.timezone)) &&
        s.data.status !== "optional",
    )
    .sort((a, b) =>
      (a.d.data.date + a.s.data.start).localeCompare(
        b.d.data.date + b.s.data.start,
      ),
    )
    .slice(0, 3);
  return (
    <>
      <header>
        <div inert={busy || !!retry}>{header}</div>
        <Tools now={now} m={m} city={city} unit={unit} rate={rate} />
      </header>
      <main>
        {!online && (
          <aside role="alert">
            Sin conexión. Conserva esta pantalla y reintenta al recuperar la
            red.
          </aside>
        )}
        {error && (
          <aside role="alert">
            No se pudo actualizar. Datos anteriores.{" "}
            <button onClick={refresh}>Reintentar</button>
          </aside>
        )}
        {!modal && notice}
        <div inert={busy || !!retry || conflict}>
          {tab === 0 && (
            <>
              <section className="hero">
                <small>
                  {dayText(date)} · {zone}
                </small>
                <h1>
                  {before
                    ? "Viaje próximo"
                    : after
                      ? "Viaje finalizado"
                      : today?.data.city || "Sin plan para hoy"}
                </h1>
                {focus && (
                  <p>
                    <MapPin />
                    {today ? "Hoy" : dayText(focus.data.date)} ·{" "}
                    {focus.data.city}
                  </p>
                )}
                <button
                  className="primary"
                  onClick={() => navigate(1, focus?.id)}
                >
                  Ver itinerario <ArrowRight />
                </button>
              </section>
              {upcoming.length > 0 && (
                <>
                  <h2>Próximos compromisos</h2>
                  <section className="panel">
                    {upcoming.map(({ d, s }) => (
                      <button
                        key={s.id}
                        className="next"
                        onClick={() => navigate(1, d.id)}
                      >
                        <span>
                          <small>{dayText(d.data.date)}</small>
                          <b>{s.data.start}</b>
                        </span>
                        <span className="grow">
                          {s.data.label?.replace(
                            /^\d\d:\d\d(–\d\d:\d\d)?\s*/,
                            "",
                          ) || title(m.targets.get(s.id) ?? s)}
                        </span>
                        <ArrowRight />
                      </button>
                    ))}
                  </section>
                </>
              )}
              {today && (
                <>
                  <h2>Plan del día</h2>
                  <Plan day={today} actions={actions} compact />
                </>
              )}
            </>
          )}
          {tab === 1 && (
            <Itinerary
              actions={actions}
              initial={expanded}
              newDay={() => open({ type: "day" })}
            />
          )}
          {tab === 2 && (
            <Library
              m={m}
              pick={actions.show}
              create={(kind) => open({ type: "new", kind })}
            />
          )}
          {tab === 3 && (
            <Budget
              m={m}
              city={city}
              date={date}
              unit={unit}
              rate={rate}
              id={id}
              run={run}
            />
          )}
        </div>
      </main>
      <nav inert={busy || !!retry || conflict}>
        {[Sun, CalendarDays, BookOpen, Wallet].map((Icon, i) => (
          <button
            key={i}
            aria-current={tab === i ? "page" : undefined}
            onClick={() => navigate(i)}
          >
            <Icon />
            {tabs[i]}
          </button>
        ))}
      </nav>
      {modal && (
        <Sheet key={modal.type} close={close} busy={busy}>
          {notice}
          <div inert={busy || !!retry || conflict}>
            {modal.type === "pick" && (
              <Library
                m={m}
                day={modal.day}
                block={modal.block}
                create={(kind) => open({ type: "new", kind })}
                pick={(item) =>
                  open({
                    type: "place",
                    item,
                    day: modal.day,
                    block: modal.block,
                  })
                }
              />
            )}
            {modal.type === "detail" && (
              <Detail
                item={modal.item}
                add={() => open({ type: "place", item: modal.item })}
              />
            )}
            {modal.type === "place" && (
              <PlaceItem {...modal} m={m} id={id} run={run} />
            )}
            {modal.type === "edit" && (
              <EditSlot m={m} id={id} item={modal.item} run={run} />
            )}
            {modal.type === "new" && (
              <NewCard m={m} kind={modal.kind} id={id} run={run} />
            )}
            {modal.type === "day" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(
                    change(
                      id,
                      "day",
                      { ...fields, timezone: destination },
                      undefined,
                      undefined,
                      String(fields.date),
                    ),
                  );
                }}
              >
                <h2>Nuevo día</h2>
                <label>
                  Fecha
                  <input type="date" name="date" required />
                </label>
                <label>
                  Ciudad
                  <input required name="city" />
                </label>
                <button className="primary">Guardar día</button>
              </form>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
function Trips({ user }: { user: string }) {
  const key = "vac_last_" + user;
  const [list, set] = useState<Trip[]>(),
    [active, select] = useState(""),
    [creating, create] = useState(false),
    [error, fail] = useState(false);
  const generation = useRef(0);
  const requested = useRef<string | null>(null);
  async function load() {
    const n = ++generation.current;
    try {
      const rows = await trips();
      if (n !== generation.current) return;
      set(rows);
      fail(false);
      let remembered = requested.current;
      try {
        remembered ??= localStorage.getItem(key);
      } catch {
        /* Keep the in-memory selection. */
      }
      select(rows.find((r) => r.id === remembered)?.id ?? "");
    } catch {
      if (n === generation.current) fail(true);
    }
  }
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    const timer = setInterval(load, 60000);
    return () => {
      generation.current++;
      window.removeEventListener("focus", load);
      clearInterval(timer);
    };
  }, []);
  function choose(id: string) {
    requested.current = id;
    try {
      localStorage.setItem(key, id);
    } catch {
      /* Storage may be disabled. */
    }
    select(id);
  }
  const header = (
    <div className="bar">
      <img src="./brand/logo-symbol.svg" alt="Travel Buddies" />
      <select
        value={active}
        aria-label="Viaje"
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">Selecciona un viaje</option>
        {list?.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <button aria-label="Nuevo viaje" onClick={() => create(true)}>
        <Plus />
      </button>
      <button aria-label="Actualizar" onClick={() => window.location.reload()}>
        <RefreshCw />
      </button>
      <button
        aria-label="Cerrar sesión"
        onClick={() => db.auth.signOut({ scope: "local" })}
      >
        <LogOut />
      </button>
    </div>
  );
  return (
    <>
      {active ? (
        <Workspace key={active} id={active} header={header} />
      ) : (
        <main className="welcome">
          <div className="cover">
            <img src="./brand/logo-full-transparent.png" alt="Travel Buddies" />
          </div>
          <section className="panel">
            <h1>Mis viajes</h1>
            {header}
            {error ? (
              <button onClick={load}>Error de conexión · Reintentar</button>
            ) : !list ? (
              <p>Cargando…</p>
            ) : (
              !list.length && <p>Sin viajes asignados.</p>
            )}
            <button className="line" onClick={() => create(true)}>
              <Plus />
              Nuevo viaje
            </button>
          </section>
        </main>
      )}
      {creating && (
        <Sheet close={() => create(false)}>
          <NewTrip
            done={(id) => {
              create(false);
              choose(id);
              load();
            }}
          />
        </Sheet>
      )}
    </>
  );
}
function App() {
  const [user, setUser] = useState<string | null | undefined>(
    client ? undefined : null,
  );
  useEffect(() => {
    const sub = client?.auth.onAuthStateChange((_, session) =>
      setUser(session?.user.id ?? null),
    );
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  return user ? (
    <Trips key={user} user={user} />
  ) : (
    <main className="welcome">
      <div className="cover">
        <img src="./brand/logo-full-transparent.png" alt="Travel Buddies" />
      </div>
      <section className="panel">
        {user === undefined ? "Cargando…" : <Login />}
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
