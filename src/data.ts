import { client } from "./client";
import { useEffect, useRef, useState } from "react";

export const db = client!;
export type Trip = { id: string; name: string };
// JSONB conserva campos distintos por biblioteca y versión del importador.
export type Fields = Record<string, any>;
export type Entry = {
  id: string;
  kind: string;
  source_id: string;
  data: Fields;
};
export type Link = {
  origin: string;
  target: string;
  relation: string;
  data: Fields;
};
export const blocks = { morning: "Mañana", afternoon: "Tarde", night: "Noche" };
export const categories = {
  restaurant: "Alimentación",
  activity: "Actividades",
  route: "Transporte",
  flight: "Vuelos",
  hotel: "Hoteles",
  info: "Información útil",
};
export type Category = keyof typeof categories;
export const unique = (values: string[]) =>
  [...new Set(values.filter(Boolean))].sort();
export const citiesOf = (s: string) =>
  s?.split(/\s*→\s*/).filter(Boolean) ?? [];
export const title = (r: Entry) =>
  r.data.name || r.data.label || r.data.issue || r.source_id;
export function locked(r: Entry) {
  const d = r.data;
  return (
    ["flight", "route"].includes(r.kind) ||
    ["transport", "flight", "route"].includes(d.type) ||
    ["confirmed", "booked", "reported_reserved"].includes(
      d.reservation_status,
    ) ||
    d.status === "confirmed"
  );
}
export function organize(rows: Entry[], links: Link[]) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const all = (kind: string) => rows.filter((r) => r.kind === kind);
  const days = all("day").sort((a, b) =>
    a.data.date.localeCompare(b.data.date),
  );
  const meta =
    all("info").find((r) => r.source_id === "travel-v1")?.data.trip ?? {};
  const occasions = new Map<string, Entry>();
  const targets = new Map<string, Entry>(),
    slots = new Map<string, Entry[]>(),
    compatible = new Map<string, Map<string, Fields>>();
  for (const l of links) {
    const ref = byId.get(l.target);
    if (!ref) continue;
    if (l.relation === "occasion") occasions.set(l.origin, ref);
    if (l.relation === "uses" || l.relation === "stay")
      targets.set(l.origin, ref);
    if (l.relation === "includes") {
      if (!slots.has(l.origin)) slots.set(l.origin, []);
      slots.get(l.origin)!.push(ref);
    }
    if (l.relation === "compatible") {
      if (!compatible.has(l.origin)) compatible.set(l.origin, new Map());
      compatible.get(l.origin)!.set(l.target, l.data);
    }
  }
  const plan = (day: Entry, block: string) =>
    (slots.get(day.id) ?? [])
      .filter((s) => s.data.block === block)
      .sort(
        (a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id),
      );
  const cities = unique([
    ...days.flatMap((d) => citiesOf(d.data.city)),
    ...rows
      .filter((r) =>
        [
          "destination",
          "place",
          "hotel",
          "restaurant",
          "activity",
          "expense",
          "budget",
        ].includes(r.kind),
      )
      .map((r) => r.data.city),
  ]);
  return {
    rows,
    all,
    days,
    meta,
    targets,
    plan,
    cities,
    compatible,
    occasions,
  };
}
export type Model = ReturnType<typeof organize>;
async function pages<T>(
  fetch: (
    start: number,
    end: number,
  ) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  const results: T[] = [];
  for (;;) {
    const { data, error } = await fetch(results.length, results.length + 399);
    if (error || !Array.isArray(data)) throw error;
    if (!data.length) return results;
    results.push(...data);
  }
}
export const trips = () =>
  pages<Trip>((a, b) =>
    db
      .from("vac_trips")
      .select("id,name")
      .order("name")
      .order("id")
      .range(a, b),
  );
export async function read(id: string) {
  const [rows, links] = await Promise.all([
    pages<Entry>((a, b) =>
      db
        .from("vac_records")
        .select("id,kind,source_id,data")
        .eq("trip_id", id)
        .in("kind", [
          "info",
          "destination",
          "place",
          "day",
          "slot",
          "activity",
          "restaurant",
          "route",
          "mode",
          "hotel",
          "flight",
          "event",
          "budget",
          "expense",
        ])
        .order("id")
        .range(a, b),
    ),
    pages<Link>((a, b) =>
      db
        .from("vac_links")
        .select("origin,target,relation,data")
        .eq("trip_id", id)
        .in("relation", ["includes", "uses", "stay", "compatible", "occasion"])
        .order("origin")
        .order("relation")
        .order("target")
        .range(a, b),
    ),
  ]);
  return organize(rows, links);
}

export function useModel(id: string) {
  const [model, set] = useState<Model>(),
    [error, fail] = useState(false);
  const version = useRef(0);
  async function refresh() {
    const n = ++version.current;
    try {
      const data = await read(id);
      if (n === version.current) {
        set(data);
        fail(false);
      }
    } catch {
      if (n === version.current) fail(true);
    }
  }
  useEffect(() => {
    refresh();
    const visible = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(visible, 60000);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    return () => {
      version.current++;
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
    };
  }, [id]);
  return { model, error, refresh };
}

export class Conflict extends Error {}
export type Save = () => Promise<void>;
export type Run = (task: Save) => void;
// Each closure keeps the same UUID and revision across retries.
export function change(
  trip: string,
  kind: string,
  data: Fields,
  previous?: Entry,
  attachments?: { day: string; target: string },
  source?: string,
): Save {
  const id = previous?.id ?? crypto.randomUUID();
  const value = { ...data, revision: crypto.randomUUID() };
  return async () => {
    if (previous) {
      let q = db
        .from("vac_records")
        .update({ data: value })
        .eq("trip_id", trip)
        .eq("id", id);
      q = previous.data.revision
        ? q.eq("data->>revision", previous.data.revision)
        : q.is("data->>revision", null);
      const { data: result, error } = await q.select("id");
      if (error) throw error;
      if (!result.length) {
        const check = await db
          .from("vac_records")
          .select("data")
          .eq("trip_id", trip)
          .eq("id", id)
          .single();
        if (check.error) throw check.error;
        if (check.data.data.revision !== value.revision) throw new Conflict();
      }
    } else {
      const { error } = await db
        .from("vac_records")
        .upsert(
          { id, trip_id: trip, kind, source_id: source ?? id, data: value },
          { onConflict: "id", ignoreDuplicates: true },
        );
      if (error) {
        if (error.code === "23505") throw new Conflict();
        throw error;
      }
      if (attachments) {
        const { day, target } = attachments;
        const { error } = await db.from("vac_links").upsert(
          [
            { trip_id: trip, origin: day, relation: "includes", target: id },
            { trip_id: trip, origin: id, relation: "uses", target },
          ],
          {
            onConflict: "trip_id,origin,relation,target",
            ignoreDuplicates: true,
          },
        );
        if (error) throw error;
      }
    }
  };
}
export function remove(trip: string, r: Entry): Save {
  return async () => {
    let q = db.from("vac_records").delete().eq("trip_id", trip).eq("id", r.id);
    q = r.data.revision
      ? q.eq("data->>revision", r.data.revision)
      : q.is("data->>revision", null);
    const { error, data } = await q.select("id");
    if (error) throw error;
    if (!data.length) {
      const check = await db
        .from("vac_records")
        .select("id")
        .eq("trip_id", trip)
        .eq("id", r.id);
      if (check.error) throw check.error;
      if (check.data.length) throw new Conflict();
    }
  };
}
