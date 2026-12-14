import { accent } from "./identity";
import { useState, useEffect } from "react";
import {
  Plus,
  LockKeyhole,
  Pencil,
  ChevronDown,
  Sunrise,
  Sun,
  Moon,
  ArrowUp,
  ArrowUpRight,
  ArrowDown,
  Trash2,
  ArrowRight,
} from "lucide-react";
import {
  blocks,
  change,
  locked,
  remove,
  title,
  type Model,
  type Entry,
  type Run,
} from "./data";
import { Forecast, dayText } from "./services";
import { Status, Times } from "./library";
type Actions = {
  m: Model;
  show: (r: Entry) => void;
  edit: (r: Entry) => void;
  add: (day: Entry, block: string) => void;
};
const periods = Object.entries(blocks);
export function Plan({
  day,
  actions,
  compact = false,
}: {
  day: Entry;
  actions: Actions;
  compact?: boolean;
}) {
  const { m, show, add, edit } = actions;
  const hotel = m.targets.get(day.id);
  return (
    <>
      {hotel && (
        <button className="stay" onClick={() => show(hotel)}>
          Alojamiento · {title(hotel)} <ArrowRight />
        </button>
      )}
      {periods.map(([k, label], index) => {
        const Icon = [Sunrise, Sun, Moon][index];
        const rows = m.plan(day, k);
        return (
          <section className={"period " + k} key={k}>
            <div className="between">
              <h3>
                <Icon />
                {label}
              </h3>
              {!compact && (
                <button
                  aria-label={"Añadir a " + label}
                  onClick={() => add(day, k)}
                >
                  <Plus />
                </button>
              )}
            </div>
            {rows.length === 0 && <small>Tiempo libre</small>}
            {rows.map((r) => {
              const target = m.targets.get(r.id);
              const event = m.occasions.get(r.id);
              const protect =
                locked(r) ||
                (!!event && locked(event)) ||
                (!!target && locked(target));
              const d = r.data;
              return (
                <div
                  className="slot"
                  data-accent={accent(
                    target?.kind ?? d.type,
                    target?.data.category,
                  )}
                  key={r.id}
                >
                  <time>
                    {d.start || "—"}
                    {d.end && <small>{d.end}</small>}
                  </time>
                  <div>
                    <button
                      className="slottext"
                      onClick={() => (target ? show(target) : edit(r))}
                    >
                      {d.label?.replace(/^\d\d:\d\d(–\d\d:\d\d)?\s*/, "") ||
                        (target ? title(target) : "Elemento")}
                      {d.notes && <small>{d.notes}</small>}
                      {d.status !== "planned" && <Status value={d.status} />}
                      {target && (
                        <small className="positive">
                          Ver ficha <ArrowUpRight />
                        </small>
                      )}
                    </button>
                    {event && (
                      <button className="stay" onClick={() => show(event)}>
                        Evento · {title(event)}
                      </button>
                    )}
                  </div>
                  {!compact && (
                    <button
                      aria-label={
                        protect ? "Ver elemento protegido" : "Editar elemento"
                      }
                      onClick={() => edit(r)}
                    >
                      {protect ? <LockKeyhole /> : <Pencil />}
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
      {day.data.notes?.length > 0 && (
        <details>
          <summary>Notas del día</summary>
          {[day.data.notes].flat().map((n, i) => (
            <p key={i}>{n}</p>
          ))}
        </details>
      )}
    </>
  );
}
export function Itinerary({
  actions,
  initial,
  newDay,
}: {
  actions: Actions;
  initial: string;
  newDay: () => void;
}) {
  const [open, set] = useState(initial);
  useEffect(() => {
    if (initial)
      document
        .getElementById("day-" + initial)
        ?.scrollIntoView({ block: "start" });
  }, [initial]);
  return (
    <>
      <div className="between">
        <h2>Itinerario</h2>
        <button className="line" onClick={newDay}>
          <Plus />
          Día
        </button>
      </div>
      {!actions.m.days.length && <p>Todavía no hay días programados.</p>}
      {actions.m.days.map((day, i) => (
        <article
          id={"day-" + day.id}
          className={"day " + (open === day.id ? "expanded" : "")}
          key={day.id}
        >
          <button
            className="dayhead"
            aria-expanded={open === day.id}
            onClick={() => set(open === day.id ? "" : day.id)}
          >
            <span className="number">{String(i + 1).padStart(2, "0")}</span>
            <span className="grow">
              <small>{dayText(day.data.date)}</small>
              <strong>{day.data.city}</strong>
            </span>
            <Forecast day={day} m={actions.m} />
            <ChevronDown />
          </button>
          {open === day.id && <Plan day={day} actions={actions} />}
        </article>
      ))}
      <small>
        Pronóstico de destino · Open-Meteo · °C mín. / máx. según disponibilidad
      </small>
    </>
  );
}
export function EditSlot({
  m,
  id,
  item,
  run,
}: {
  m: Model;
  id: string;
  item: Entry;
  run: Run;
}) {
  const target = m.targets.get(item.id);
  const d = item.data;
  const day = m.days.find((day) =>
    m.plan(day, d.block).some((s) => s.id === item.id),
  );
  const [block, set] = useState(d.block);
  if (!day) return null;
  const rows = m.plan(day, block);
  const i = rows.findIndex((s) => s.id === item.id);
  const event = m.occasions.get(item.id);
  const protect =
    locked(item) || (!!event && locked(event)) || (!!target && locked(target));
  function move(direction: number) {
    const other = rows[i + direction];
    if (!other) return;
    const after = rows[i + direction * 2];
    const pos = other.data.position;
    run(
      change(
        id,
        "slot",
        {
          ...d,
          position: after ? (pos + after.data.position) / 2 : pos + direction,
        },
        item,
      ),
    );
  }
  return (
    <>
      <h2>{d.label || (target && title(target))}</h2>
      {protect ? (
        <>
          <p>
            <LockKeyhole /> Elemento protegido. Se conservan el horario y la
            reserva.
          </p>
          <p>{d.notes}</p>
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(
                change(
                  id,
                  "slot",
                  {
                    ...d,
                    label: d.label?.replace(/^\d\d:\d\d(–\d\d:\d\d)?\s*/, ""),
                    start: f.get("start") || null,
                    end: f.get("end") || null,
                    notes: f.get("notes"),
                    block,
                    position:
                      block === d.block
                        ? d.position
                        : (rows.at(-1)?.data.position ?? -1) + 1,
                  },
                  item,
                ),
              );
            }}
          >
            <label>
              Bloque
              <select value={block} onChange={(e) => set(e.target.value)}>
                {periods.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <Times data={d} />
            <button className="primary">Guardar cambios</button>
          </form>
          <div className="wrap">
            <button disabled={i <= 0} onClick={() => move(-1)}>
              <ArrowUp />
              Subir
            </button>
            <button
              disabled={i < 0 || i === rows.length - 1}
              onClick={() => move(1)}
            >
              <ArrowDown />
              Bajar
            </button>
            <button
              className="negative"
              onClick={() => {
                if (
                  confirm(
                    "¿Quitar este elemento del plan? La ficha se conserva.",
                  )
                )
                  run(remove(id, item));
              }}
            >
              <Trash2 />
              Quitar
            </button>
          </div>
        </>
      )}
    </>
  );
}
