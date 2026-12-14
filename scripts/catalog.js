import { travelCatalog } from "./travel.js";
const kinds = new Set(
  "destination place day slot restaurant activity route mode flight hotel event budget expense info anchor offer recommendation source".split(
    " ",
  ),
);
function valid(ok, message) {
  if (!ok) throw Error(message);
}
const string = (v) => typeof v === "string" && v.trim().length > 0;
const object = (v) => v && typeof v === "object" && !Array.isArray(v);
export function catalog({
  slug,
  name,
  records = [],
  links = [],
  days = [],
  food,
  travel,
  foodHash,
}) {
  valid(string(slug) && string(name), "Falta slug o nombre");
  valid(
    [records, links, days].every(Array.isArray),
    "Se requieren listas de registros, enlaces y días",
  );
  const rows = new Map(),
    edges = new Map();
  function add(kind, id, data) {
    valid(
      kinds.has(kind) && string(id) && object(data),
      "Registro inválido: " + kind,
    );
    let key = JSON.stringify([kind, id]);
    valid(!rows.has(key), "Duplicado " + key);
    rows.set(key, { kind, id, data });
  }
  function link(from, relation, to, data = {}) {
    valid(
      [from, to].every((x) => Array.isArray(x) && x.length === 2) &&
        string(relation) &&
        object(data),
      "Enlace inválido",
    );
    const key = JSON.stringify([from, relation, to]);
    valid(!edges.has(key), "Relación duplicada " + key);
    edges.set(key, { from, relation, to, data });
  }
  for (const r of records) add(r.kind, r.id, r.data);
  for (const l of links) link(l.from, l.relation, l.to, l.data);
  if (food) {
    valid(
      food.schema_version === 1 && Array.isArray(food.restaurants),
      "Se requiere Food v1",
    );
    const {
      restaurants,
      recommended_by_itinerary = [],
      christmas_options = [],
      sources = [],
      ...meta
    } = food;
    add("info", "food-v1", meta);
    const anchors = new Map();
    for (const r of restaurants) {
      valid(string(r.name), "Restaurante sin nombre");
      add("restaurant", r.id, r);
      for (const a of r.nearby_activities ?? []) {
        if (!anchors.has(a.activity_id)) {
          add("anchor", a.activity_id, { name: a.name });
          anchors.set(a.activity_id, a.name);
        }
        valid(
          anchors.get(a.activity_id) === a.name,
          "Referencia ambigua " + a.activity_id,
        );
        link(["anchor", a.activity_id], "near", ["restaurant", r.id], a);
      }
    }
    for (const r of recommended_by_itinerary) {
      valid(string(r.context_id), "Falta contexto");
      const id = JSON.stringify([r.context_id, r.restaurant_id]);
      add("recommendation", id, r);
      link(["recommendation", id], "suggests", ["restaurant", r.restaurant_id]);
    }
    for (const o of christmas_options) {
      add("offer", o.event_id, o);
      if (o.restaurant_id !== null)
        link(["offer", o.event_id], "venue", ["restaurant", o.restaurant_id]);
    }
    for (const [i, s] of sources.entries()) {
      let id = "food-" + i;
      add("source", id, s);
      if (s.record_id !== null)
        link(["source", id], "documents", [
          restaurants.some((r) => r.id === s.record_id)
            ? "restaurant"
            : "offer",
          s.record_id,
        ]);
    }
  }
  if (travel) travelCatalog({ slug, food, foodHash, travel, days }, add, link);
  for (const { blocks, ...day } of days) {
    const id = day.date;
    valid(
      /^\d{4}-\d\d-\d\d$/.test(id) &&
        new Date(id).toISOString().slice(0, 10) === id &&
        string(day.city) &&
        string(day.timezone),
      "Día inválido",
    );
    new Intl.DateTimeFormat("es", { timeZone: day.timezone });
    add("day", id, day);
    if (day.hotel != null) link(["day", id], "stay", ["hotel", day.hotel]);
    valid(
      object(blocks) && Object.keys(blocks).length === 3,
      "Se requieren tres bloques",
    );
    for (const block of ["morning", "afternoon", "night"]) {
      valid(Array.isArray(blocks[block]), "Falta bloque " + block);
      for (const [i, item] of blocks[block].entries()) {
        const slot = id + "-" + block + "-" + i;
        valid(
          ["pending", "confirmed", "optional", "planned"].includes(
            item.status,
          ) && string(item.label),
          "Elemento inválido",
        );
        for (const t of [item.start, item.end])
          valid(
            t == null || /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
            "Hora inválida",
          );
        if (item.timezone != null)
          new Intl.DateTimeFormat("es", { timeZone: item.timezone });
        if (item.type === "activity")
          valid(item.ref?.[0] === "activity", "Actividad sin referencia");
        if (item.type === "meal")
          valid(
            item.ref == null
              ? item.status === "pending"
              : ["restaurant", "hotel"].includes(item.ref[0]),
            "Referencia gastronómica inválida",
          );
        add("slot", slot, { ...item, block, position: i });
        link(["day", id], "includes", ["slot", slot]);
        if (item.ref != null) link(["slot", slot], "uses", item.ref);
      }
    }
  }
  for (const { from, to, relation } of edges.values()) {
    for (const ref of [from, to])
      valid(
        rows.has(JSON.stringify(ref)),
        "Referencia inexistente " + JSON.stringify(ref),
      );
    if (relation === "compatible")
      valid(
        from[0] === "activity" && to[0] === "restaurant",
        "Compatibilidad inválida",
      );
  }
  valid(rows.size > 0, "Sin registros");
  return {
    slug,
    name,
    records: [...rows.values()],
    links: [...edges.values()],
  };
}
