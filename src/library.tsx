import { accent } from "./identity";
import { useState } from "react";
import {
  Plus,
  Star,
  Search,
  ChevronRight,
  MapPin,
  ExternalLink,
} from "lucide-react";
import {
  type Entry,
  type Model,
  type Category,
  type Run,
  type Fields,
  categories,
  unique,
  title,
  change,
  citiesOf,
  blocks,
} from "./data";
import { dayText } from "./services";
export const statusLabels: Record<string, string> = {
  confirmed: "Confirmado",
  planned: "Previsto",
  optional: "Opcional",
  pending: "Pendiente",
  pending_verification: "Por verificar",
  reference: "Referencia",
  reported_reserved: "Reserva indicada",
  booked: "Reservado",
  not_booked: "Sin reservar",
  recommended: "Recomendado",
  not_required: "Sin reserva necesaria",
  required: "Reserva necesaria",
  not_recorded: "Sin verificar",
  estimated: "Estimado",
  published: "Publicado",
  free: "Gratis",
  included: "Incluido",
  reported_paid: "Pago indicado",
};
export function Status({ value }: { value?: string }) {
  return value ? (
    <small className={"tag " + value}>{statusLabels[value] ?? value}</small>
  ) : null;
}
const labels: Record<string, string> = {
  name: "Nombre",
  city: "Ciudad",
  description: "Descripción",
  hours_display: "Horario",
  special_hours: "Excepciones",
  weekly_hours: "Semana",
  address: "Dirección",
  official_url: "Web oficial",
  google_maps_url: "Google Maps",
  menu_url: "Carta",
  price_note: "Precios",
  price_status: "Tipo de precio",
  price_family_est: "Familia",
  price_adult: "Adulto",
  price_child: "Niño",
  google_rating: "Valoración",
  observations: "Notas",
  status: "Estado",
  reservation_status: "Reserva",
  what_to_do: "Qué hacer",
  photo_url: "Fotografía",
  family_note: "En familia",
  checked_baggage_included: "Equipaje facturado",
  origin: "Origen",
  destination: "Destino",
  departure_local: "Salida",
  arrival_local: "Llegada",
  duration_min: "Minutos",
  schedule_description: "Horario",
  instructions: "Indicaciones",
  issue: "Pendiente",
  next_step: "Siguiente paso",
  verified_on: "Verificado",
  price: "Precio",
  phone: "Teléfono",
  email: "Correo",
  cuisine: "Cocina",
  specialty: "Especialidad",
  notes: "Notas",
  breakfast: "Desayuno",
  lunch: "Comida",
  dinner: "Cena",
  check_in_local: "Entrada",
  check_out_local: "Salida",
  currency: "Moneda",
  timezone: "Zona horaria",
};
const meals = { breakfast: "Desayuno", lunch: "Comida", dinner: "Cena" };
const validUrl = (v: unknown) =>
  typeof v === "string" && /^https?:\/\//i.test(v);
function Value({ v }: { v: any }) {
  if (v == null) return <>—</>;
  if (typeof v === "boolean") return <>{v ? "Sí" : "No"}</>;
  if (Array.isArray(v))
    return (
      <>
        {v.length
          ? v.map((x, i) => (
              <div key={i}>
                <Value v={x} />
              </div>
            ))
          : "Sin entradas"}
      </>
    );
  if (typeof v === "object")
    return (
      <>
        {Object.entries(v).map(([k, x]) => (
          <div key={k}>
            {labels[k] ?? k.replaceAll("_", " ")} · <Value v={x} />
          </div>
        ))}
      </>
    );
  if (validUrl(v))
    return (
      <a href={v} target="_blank" rel="noreferrer">
        Abrir <ExternalLink />
      </a>
    );
  if (typeof v === "number") return <span className="numeric">{v}</span>;
  return <>{statusLabels[v] ?? String(v)}</>;
}
export function Detail({ item, add }: { item: Entry; add: () => void }) {
  const d = item.data;
  const summary = [
    "what_to_do",
    "hours_display",
    "schedule_description",
    "special_hours",
    "departure_local",
    "arrival_local",
    "google_rating",
    "price",
    "price_note",
    "price_basis",
    "price_status",
    "address",
    "instructions",
    "observations",
    "next_step",
    "verified_on",
  ];
  const fields = (keys: string[]) =>
    keys
      .filter((k) => d[k] != null && d[k] !== "")
      .map((k) => (
        <div className="attribute" key={k}>
          <small>{labels[k] ?? k.replaceAll("_", " ")}</small>
          <div
            className={
              /^(hours_display|departure_local|arrival_local|price|verified_on|date)$/.test(
                k,
              )
                ? "numeric"
                : undefined
            }
          >
            <Value v={d[k]} />
          </div>
        </div>
      ));
  const urls = ["google_maps_url", "official_url", "menu_url", "photo_url"];
  return (
    <>
      <h2>{title(item)}</h2>
      <p>
        {d.city} <Status value={d.status} />{" "}
        <Status value={d.reservation_status} />
      </p>
      <button className="primary" onClick={add}>
        <Plus />
        Añadir al itinerario
      </button>
      {validUrl(d.photo_url) && d.photo_kind !== "reference_page" && (
        <img
          src={d.photo_url}
          alt={title(item)}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
      <p>{d.description}</p>
      <div className="wrap">
        {urls
          .filter((k) => validUrl(d[k]))
          .map((k) => (
            <a key={k} href={d[k]} target="_blank" rel="noreferrer">
              {k === "google_maps_url" ? <MapPin /> : <ExternalLink />}
              {labels[k]}
            </a>
          ))}
      </div>
      {fields(summary)}
      <details>
        <summary>Más información</summary>
        {fields(
          Object.keys(d).filter(
            (k) =>
              ![
                ...summary,
                ...urls,
                "name",
                "city",
                "description",
                "status",
                "reservation_status",
                "revision",
                "trip_id",
                "id",
              ].includes(k),
          ),
        )}
      </details>
    </>
  );
}
type Props = {
  m: Model;
  pick: (item: Entry) => void;
  create: (k: Category) => void;
  day?: Entry;
  block?: string;
};
export function Library({ m, pick, create, day, block }: Props) {
  const [category, choose] = useState<Category>("restaurant"),
    [query, search] = useState(""),
    [city, setCity] = useState(
      day ? (citiesOf(day.data.city).at(-1) ?? "") : "",
    ),
    [meal, setMeal] = useState(""),
    [context, setContext] = useState(""),
    [near, sort] = useState(false),
    [filter, setFilter] = useState("");
  const food = category === "restaurant";
  const kinds =
    category === "route"
      ? ["route", "mode"]
      : category === "info"
        ? ["info", "event"]
        : [category];
  const rows = m.rows.filter(
    (r) =>
      kinds.includes(r.kind) &&
      !(
        r.kind === "info" &&
        /^(mapping:|context:|travel-v1$|food-v1$)/.test(r.source_id)
      ),
  );
  const matches = m.compatible.get(context);
  const minutes = (r: Entry) =>
    context ? matches?.get(r.id)?.walking_min_est : r.data.hotel_walk_min_est;
  const activities = m
    .all("activity")
    .filter((a) => m.compatible.has(a.id) && (!city || city === a.data.city));
  const field =
    category === "activity"
      ? "category"
      : category === "route"
        ? "mode"
        : "status";
  const options = unique(rows.map((r) => r.data[field]));
  const normalized = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const results = rows
    .filter((r) => {
      const d = r.data;
      return (
        (!city || d.city === city) &&
        (!food ||
          ((!meal || d[meal] === true) && (!context || matches?.has(r.id)))) &&
        (!filter || d[field] === filter) &&
        normalized(
          [
            title(r),
            d.description,
            d.city,
            d.neighborhood,
            d.cuisine,
            d.specialty,
            d.flight_number,
          ].join(" "),
        ).includes(normalized(query))
      );
    })
    .sort(
      (a, b) =>
        (near ? (minutes(a) ?? Infinity) - (minutes(b) ?? Infinity) : 0) ||
        title(a).localeCompare(title(b)),
    );
  return (
    <>
      <div className="between">
        <h2>
          {day
            ? "Añadir · " + blocks[block as keyof typeof blocks]
            : "Bibliotecas"}
        </h2>
        <button className="line" onClick={() => create(category)}>
          <Plus />
          Nuevo
        </button>
      </div>
      {day && <small>{dayText(day.data.date)} · Elige una ficha</small>}
      <div className="grid">
        <select
          aria-label="Categoría"
          value={category}
          onChange={(e) => {
            choose(e.target.value as Category);
            setFilter("");
            search("");
            setContext("");
            sort(false);
            setMeal("");
            setCity("");
          }}
        >
          {Object.entries(categories).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          aria-label="Ciudad"
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            setContext("");
          }}
        >
          <option value="">Todas las ciudades</option>
          {unique([...m.cities, ...rows.map((r) => r.data.city)]).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <label className="search">
        <Search />
        <input
          placeholder="Buscar por nombre o zona"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {food ? (
        <>
          <div className="grid">
            <select
              aria-label="Comida"
              value={meal}
              onChange={(e) => setMeal(e.target.value)}
            >
              <option value="">Toda comida</option>
              {Object.entries(meals).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Actividad cercana"
              value={context}
              onChange={(e) => setContext(e.target.value)}
            >
              <option value="">Toda actividad</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {title(a)}
                </option>
              ))}
            </select>
          </div>
          <button
            className={near ? "line active" : "line"}
            aria-pressed={near}
            onClick={() => sort(!near)}
          >
            <MapPin />
            Más cerca de {context ? "la actividad" : "tu hotel"}
          </button>
        </>
      ) : (
        options.length > 0 && (
          <select
            aria-label="Filtrar"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos los tipos y estados</option>
            {options.map((x) => (
              <option key={x} value={x}>
                {statusLabels[x] ?? x}
              </option>
            ))}
          </select>
        )
      )}
      <p className="muted">{results.length} resultados</p>
      {!results.length && <p>Prueba a quitar filtros o elegir otra ciudad.</p>}
      {results.map((r) => (
        <button
          className="card between"
          data-accent={accent(r.kind, r.data.category)}
          key={r.id}
          onClick={() => pick(r)}
        >
          <div>
            <strong>{title(r)}</strong>
            <small>
              {[r.data.city, r.data.neighborhood, r.data.category]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <div className="wrap">
              {r.data.google_rating && (
                <span className="rating">
                  <Star />
                  {r.data.google_rating}
                </span>
              )}
              {minutes(r) != null && (
                <small className="numeric">{minutes(r)} min a pie</small>
              )}
              <Status value={r.data.reservation_status ?? r.data.status} />
            </div>
          </div>
          {day ? <Plus /> : <ChevronRight />}
        </button>
      ))}
    </>
  );
}
export function NewCard({
  kind,
  m,
  id,
  run,
}: {
  kind: Category;
  m: Model;
  id: string;
  run: Run;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const d: Fields = Object.fromEntries(form);
        for (const key of Object.keys(d)) if (!d[key]) d[key] = null;
        if (!d.name?.trim()) return;
        if (kind === "restaurant")
          for (const key of Object.keys(meals)) d[key] = form.has(key) || null;
        run(change(id, kind, d));
      }}
    >
      <h2>Nuevo · {categories[kind]}</h2>
      {[
        "name",
        "city",
        "description",
        "hours_display",
        "price",
        "address",
        "google_maps_url",
        "official_url",
        "photo_url",
      ].map((k) => (
        <label key={k}>
          {labels[k]}
          <input
            name={k}
            list={k === "city" ? "cities" : undefined}
            type={k.endsWith("_url") ? "url" : "text"}
            required={k === "name"}
            pattern={k === "name" ? ".*\\S.*" : undefined}
          />
        </label>
      ))}
      <datalist id="cities">
        {m.cities.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </datalist>
      {kind === "restaurant" && (
        <div className="wrap">
          {Object.entries(meals).map(([k, v]) => (
            <label key={k}>
              <input type="checkbox" name={k} />
              {v}
            </label>
          ))}
        </div>
      )}
      <label>
        Estado
        <select name="status">
          {["pending", "planned", "confirmed", "optional"].map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      </label>
      <button className="primary">Guardar ficha</button>
    </form>
  );
}
export function PlaceItem({
  m,
  id,
  item,
  run,
  day,
  block,
}: {
  m: Model;
  id: string;
  item: Entry;
  run: Run;
  day?: Entry;
  block?: string;
}) {
  const [date, setDate] = useState(
    day ??
      m.days.find(
        (d) => d.data.date === item.data.departure_local?.slice(0, 10),
      ) ??
      m.days[0],
  );
  const departure = item.data.departure_local;
  const time =
    typeof departure === "string" ? departure.slice(11, 16) : undefined;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const b = String(f.get("block"));
        const position = (m.plan(date, b).at(-1)?.data.position ?? -1) + 1;
        run(
          change(
            id,
            "slot",
            {
              block: b,
              position,
              start: f.get("start") || null,
              end: f.get("end") || null,
              notes: f.get("notes"),
              status:
                item.data.status === "confirmed" ? "confirmed" : "planned",
              type: item.kind === "restaurant" ? "meal" : item.kind,
            },
            undefined,
            { day: date.id, target: item.id },
          ),
        );
      }}
    >
      <h2>{title(item)}</h2>
      {!date ? (
        <p>Primero crea un día en Itinerario.</p>
      ) : (
        <>
          <label>
            Día
            <select
              value={date.id}
              onChange={(e) =>
                setDate(m.days.find((d) => d.id === e.target.value)!)
              }
            >
              {m.days.map((d) => (
                <option value={d.id} key={d.id}>
                  {dayText(d.data.date)} · {d.data.city}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bloque
            <select name="block" defaultValue={block}>
              {Object.entries(blocks).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <Times data={{ start: time }} />
          <button className="primary">Añadir al itinerario</button>
        </>
      )}
    </form>
  );
}
export function Times({ data = {} }: { data?: Fields }) {
  return (
    <>
      <div className="grid">
        <label>
          Inicio
          <input name="start" type="time" defaultValue={data.start} />
        </label>
        <label>
          Fin
          <input name="end" type="time" defaultValue={data.end} />
        </label>
      </div>
      <label>
        Notas
        <textarea name="notes" defaultValue={data.notes ?? ""} />
      </label>
    </>
  );
}
