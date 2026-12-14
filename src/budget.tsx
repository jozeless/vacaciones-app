import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import {
  type Entry,
  type Model,
  type Run,
  change,
  remove,
  unique,
} from "./data";
import { money, dayText } from "./services";
type Props = {
  m: Model;
  id: string;
  city: string;
  date: string;
  unit: string;
  rate?: { rate: number; date: string };
  run: Run;
};
export function Budget({ m, id, city, date, unit, rate, run }: Props) {
  const [selected, select] = useState(city || m.cities[0] || "");
  const [editing, edit] = useState<Entry | "new">();
  const [currency, choose] = useState(unit || "EUR");
  const budget = m.all("budget").find((r) => r.data.city === selected);
  const expenses = m
    .all("expense")
    .filter((r) => r.data.city === selected)
    .sort((a, b) => b.data.date.localeCompare(a.data.date));
  const total =
    expenses.reduce((n, r) => n + Math.round(r.data.eur * 100), 0) / 100;
  const remaining = (budget?.data.amount ?? 0) - total;
  const previous = editing === "new" ? undefined : editing;
  const old = previous?.data;
  const local = unit && unit !== "EUR" ? unit : null;
  const fx = old && old.currency !== "EUR" ? old.rate : rate?.rate;
  const cities = unique([selected, ...m.cities]);
  return (
    <>
      <div className="between">
        <h2>Budget</h2>
        <select
          aria-label="Ciudad de presupuesto"
          value={selected}
          onChange={(e) => {
            select(e.target.value);
            edit(undefined);
          }}
        >
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {!selected ? (
        <p>Añade primero un día con ciudad.</p>
      ) : (
        <>
          <section className="panel balance">
            <small>Saldo restante · {selected}</small>
            <h1 className={remaining < 0 ? "negative" : "positive"}>
              {money(remaining, "EUR")}
            </h1>
            <p>
              Gastado · <span className="numeric">{money(total, "EUR")}</span>
            </p>
            <form
              key={selected + budget?.data.revision}
              onSubmit={(e) => {
                e.preventDefault();
                const amount = Number(
                  new FormData(e.currentTarget).get("budget"),
                );
                run(
                  change(
                    id,
                    "budget",
                    { city: selected, amount, currency: "EUR" },
                    budget,
                    undefined,
                    "budget-" + selected,
                  ),
                );
              }}
            >
              <label>
                Presupuesto inicial en EUR
                <div className="row">
                  <input
                    name="budget"
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    defaultValue={budget?.data.amount ?? 0}
                  />
                  <button className="primary">Guardar</button>
                </div>
              </label>
            </form>
          </section>
          <div className="between">
            <h3>Gastos</h3>
            <button
              className="line"
              onClick={() => {
                edit("new");
                choose(unit || "EUR");
              }}
            >
              <Plus />
              Gasto
            </button>
          </div>
          {editing && (
            <form
              key={previous?.id ?? "new"}
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const amount = Number(f.get("amount"));
                const factor = currency === "EUR" ? 1 : Number(f.get("rate"));
                const historical =
                  old && old.currency === currency && old.rate === factor;
                const target = String(f.get("city"));
                const task = change(
                  id,
                  "expense",
                  {
                    name: String(f.get("name")).trim(),
                    amount,
                    currency,
                    date: f.get("date"),
                    city: target,
                    rate: factor,
                    rateDate: historical
                      ? old.rateDate
                      : currency !== "EUR" && factor === rate?.rate
                        ? rate.date
                        : "Manual",
                    eur: Math.round((amount / factor) * 100) / 100,
                  },
                  previous,
                );
                run(async () => {
                  await task();
                  edit(undefined);
                  select(target);
                });
              }}
            >
              <label>
                Concepto
                <input
                  required
                  pattern=".*\S.*"
                  name="name"
                  defaultValue={old?.name}
                />
              </label>
              <div className="grid">
                <label>
                  Importe
                  <input
                    type="number"
                    name="amount"
                    required
                    min="0.01"
                    step="0.01"
                    defaultValue={old?.amount}
                  />
                </label>
                <label>
                  Moneda
                  <select
                    value={currency}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {local && <option>{local}</option>}
                    <option>EUR</option>
                  </select>
                </label>
              </div>
              {currency !== "EUR" && (
                <label>
                  1 EUR en {currency} ·{" "}
                  {old?.currency === currency
                    ? "Cambio guardado"
                    : rate
                      ? "Frankfurter · " + rate.date
                      : "Introduce el cambio manual"}
                  <input
                    type="number"
                    required
                    name="rate"
                    min="0.00000001"
                    step="any"
                    defaultValue={fx}
                    readOnly={old?.currency === currency}
                  />
                </label>
              )}
              <label>
                Fecha
                <input
                  type="date"
                  name="date"
                  required
                  defaultValue={old?.date ?? date}
                />
              </label>
              <label>
                Ciudad
                <select name="city" defaultValue={old?.city ?? selected}>
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <div className="row">
                <button className="primary">Guardar gasto</button>
                <button type="button" onClick={() => edit(undefined)}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {!expenses.length && <p>Sin gastos registrados.</p>}
          {expenses.map((r) => (
            <div key={r.id} className="card between expense">
              <div>
                <strong>{r.data.name}</strong>
                <small>
                  {dayText(r.data.date)} ·{" "}
                  {money(r.data.amount, r.data.currency)}
                </small>
                {r.data.currency !== "EUR" && (
                  <small>
                    1 EUR = {r.data.rate} {r.data.currency} · {r.data.rateDate}
                  </small>
                )}
              </div>
              <span>{money(r.data.eur, "EUR")}</span>
              <button
                aria-label="Editar gasto"
                onClick={() => {
                  edit(r);
                  choose(r.data.currency);
                  window.scrollTo(0, 0);
                }}
              >
                <Pencil />
              </button>
              <button
                aria-label="Eliminar gasto"
                onClick={() => {
                  if (confirm("¿Eliminar este gasto?"))
                    run(async () => {
                      await remove(id, r)();
                      if (previous?.id === r.id) edit(undefined);
                    });
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
