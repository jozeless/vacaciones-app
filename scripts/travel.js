import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export function readLibraries(foodFile, travelFile) {
  const bytes = readFileSync(foodFile);
  return {
    food: JSON.parse(bytes),
    foodHash: createHash("sha256").update(bytes).digest("hex"),
    travel: travelFile ? JSON.parse(readFileSync(travelFile)) : undefined,
  };
}
function check(ok, msg) {
  if (!ok) throw Error("Travel v1: " + msg);
}
function instant(value, zone) {
  check(
    typeof zone === "string" && /T\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(value),
    "fecha de vuelo",
  );
  const date = new Date(value);
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
  check(
    local === value.slice(0, 19).replace("T", " "),
    "desfase horario incorrecto",
  );
  return date.getTime();
}
function flightTimes(flights) {
  const times = new Map();
  for (const f of flights) {
    const start = instant(f.departure_local, f.origin_timezone),
      end = instant(f.arrival_local, f.destination_timezone);
    check(
      end > start && (end - start) / 60000 === f.duration_min,
      "duración de vuelo",
    );
    times.set(f.id, { start, end });
  }
  for (const f of flights) {
    const { start, end } = times.get(f.id);
    if (f.connection_from_flight_id)
      check(
        (start - times.get(f.connection_from_flight_id)?.end) / 60000 ===
          f.connection_minutes && f.connection_minutes >= 0,
        "escala de llegada",
      );
    if (f.connection_to_flight_id)
      check(
        (times.get(f.connection_to_flight_id)?.start - end) / 60000 ===
          f.connection_minutes && f.connection_minutes >= 0,
        "escala de salida",
      );
  }
}
function fields(r) {
  for (const [key, value] of Object.entries(r)) {
    if (value == null) continue;
    if (key.endsWith("timezone"))
      new Intl.DateTimeFormat("es", { timeZone: value });
    if (key.includes("price") && !/(status|unit|note|basis)$/.test(key)) {
      check(Number.isFinite(value) && value >= 0, "precio inválido");
      const max = r[key.replace(/_min$/, "_max")];
      if (max != null) check(value <= max, "rango de precio");
    }
  }
  if (r.currency != null) check(/^[A-Z]{3}$/.test(r.currency), "moneda");
  if (r.latitude != null || r.longitude != null)
    check(
      Number.isFinite(r.latitude) &&
        Number.isFinite(r.longitude) &&
        Math.abs(r.latitude) <= 90 &&
        Math.abs(r.longitude) <= 180,
      "coordenadas",
    );
  if (r.reservation_status != null)
    check(
      [
        "confirmed",
        "reported_reserved",
        "booked",
        "not_booked",
        "not_required",
        "recommended",
        "required",
        "pending_verification",
        "not_recorded",
      ].includes(r.reservation_status),
      "reserva",
    );
  if (r.price_status != null)
    check(
      [
        "published",
        "estimated",
        "free",
        "included",
        "reported_paid",
        "pending_verification",
      ].includes(r.price_status),
      "estado de precio",
    );
  if (r.status != null)
    check(
      [
        "confirmed",
        "planned",
        "optional",
        "pending_verification",
        "reference",
      ].includes(r.status),
      "estado",
    );
}

export function travelCatalog(
  { slug, food, foodHash, travel: t, days },
  add,
  link,
) {
  check(
    t.schema_name === "travel_libraries" && t.schema_version === 1,
    "esquema",
  );
  const {
    food_catalog: manifest,
    food_contexts,
    activity_restaurants,
  } = t.relations;
  check(
    t.trip_id === slug && t.trip.id === slug && manifest.trip_id === slug,
    "viaje distinto",
  );
  check(
    food &&
      manifest.schema_version === food.schema_version &&
      manifest.restaurants === food.restaurants.length &&
      foodHash &&
      manifest.sha256 === foodHash,
    "SHA-256 o versión de Food incorrectos",
  );
  for (const d of days)
    check(
      d.date >= t.trip.start_date && d.date <= t.trip.end_date,
      "día fuera del viaje",
    );
  add("info", "travel-v1", {
    trip: t.trip,
    verified_on: t.verified_on,
    food_catalog: manifest,
    column_order: t.column_order,
    validation_report: t.validation_report,
  });
  const groups = {
    activities: "activity",
    places: "place",
    hotels: "hotel",
    events: "event",
    flights: "flight",
    transport: null,
    sources: "source",
  };
  const transport = new Map(t.transport.map((r) => [r.id, r.record_type]));
  check(
    transport.size === t.transport.length &&
      [...transport.values()].every((v) => ["route", "mode"].includes(v)),
    "transporte inválido o duplicado",
  );
  const own = (r) => check(r.trip_id === slug, "referencia a otro viaje");
  for (const r of [
    ...food.restaurants,
    ...(food.recommended_by_itinerary ?? []),
    ...(food.christmas_options ?? []),
    ...(food.sources ?? []),
  ])
    if (r.trip_id != null) own(r);
  const ref = (kind, id) =>
    kind === "food_context" ? ["info", "context:" + id] : [kind, id];
  const targets = {
    place: "place",
    related_place: "place",
    origin_place: "place",
    destination_place: "place",
    venue_place: "place",
    waypoint_place: "place",
    optional_stop_place: "place",
    nearby_transport_place: "place",
    nearby_supermarket_place: "place",
    hotel: "hotel",
    event: "event",
    holiday_event: "event",
    restaurant: "restaurant",
    service: "mode",
    transfer: "route",
    transport: "transport",
    alternative: "transport",
    connection_from_flight: "flight",
    connection_to_flight: "flight",
    source: "source",
    activity: "activity",
    context: "food_context",
  };
  function references(from, r) {
    for (const [key, value] of Object.entries(r)) {
      if (
        value == null ||
        key === "trip_id" ||
        key === "record_id" ||
        key === "target_id"
      )
        continue;
      if (from[0] === "activity" && key === "restaurant_ids") continue;
      if (key !== "sources" && !/_ids?$/.test(key)) continue;
      const field = key === "sources" ? "source" : key.replace(/_ids?$/, "");
      const kind = targets[field];
      check(typeof kind === "string", "campo desconocido " + key);
      const ids = key.endsWith("s") ? value : [value];
      check(Array.isArray(ids), "lista " + key);
      for (const id of ids)
        link(
          from,
          key,
          ref(kind === "transport" ? transport.get(id) : kind, id),
        );
    }
  }
  for (const [table, kind] of Object.entries(groups)) {
    check(Array.isArray(t[table]), "falta " + table);
    for (const r of t[table]) {
      if (table !== "sources" || r.trip_id != null) own(r);
      fields(r);
      const type = kind ?? transport.get(r.id);
      add(type, r.id, r);
      references([type, r.id], r);
    }
  }
  flightTimes(t.flights);
  for (const r of t.pending_verification) {
    own(r);
    check(typeof r.id === "string" && r.id.trim(), "pendiente sin ID");
    const id = "pending:" + r.id;
    add("info", id, r);
    references(["info", id], r);
    link(["info", id], "review", [
      r.library === "transport"
        ? transport.get(r.record_id)
        : groups[r.library],
      r.record_id,
    ]);
  }
  const mappings = new Map();
  for (const r of t.id_mapping) {
    own(r);
    check(r.source_namespace && r.source_id, "alias vacío");
    const key = JSON.stringify([r.source_namespace, r.source_id]);
    const id = "mapping:" + key;
    add("info", id, r);
    const target = ref(r.target_type, r.target_id);
    mappings.set(key, target);
    link(["info", id], "resolves", target);
    for (const a of r.activity_ids)
      link(["info", id], "activity", ["activity", a]);
  }
  function resolve(ns, id) {
    const target = mappings.get(JSON.stringify([ns, id]));
    check(target, "equivalencia ausente " + ns);
    return target;
  }
  const anchors = new Set();
  for (const r of food.restaurants) {
    if (r.hotel_anchor)
      link(
        ["restaurant", r.id],
        "hotel_anchor",
        resolve("food.restaurants.hotel_anchor", r.hotel_anchor),
      );
    for (const a of r.nearby_activities ?? []) anchors.add(a.activity_id);
    for (const e of r.holiday_events ?? [])
      link(
        ["restaurant", r.id],
        "holiday",
        resolve("food.restaurants.holiday_events.event_id", e.event_id),
      );
  }
  for (const id of anchors)
    link(
      ["anchor", id],
      "resolves",
      resolve("food.nearby_activities.activity_id", id),
    );
  for (const o of food.christmas_options ?? [])
    link(
      ["offer", o.event_id],
      "resolves",
      resolve("food.christmas_options.event_id", o.event_id),
    );
  for (const c of food_contexts) {
    own(c);
    check(c.id, "contexto sin ID");
    const from = ref("food_context", c.id);
    add(...from, c);
    references(from, c);
    const suggestions = (food.recommended_by_itinerary ?? []).filter(
      (r) => r.context_id === c.id,
    );
    check(
      suggestions.length === c.source_count &&
        suggestions.length === c.restaurant_ids.length &&
        suggestions.every((r) => c.restaurant_ids.includes(r.restaurant_id)),
      "contexto gastronómico incoherente",
    );
  }
  for (const r of food.recommended_by_itinerary ?? [])
    link(
      ["recommendation", JSON.stringify([r.context_id, r.restaurant_id])],
      "context",
      resolve("food.recommended_by_itinerary.context_id", r.context_id),
    );
  const pairs = new Set();
  for (const r of activity_restaurants) {
    own(r);
    const { activity_id: a, restaurant_id: b, trip_id, ...details } = r;
    const from = ["activity", a];
    link(from, "compatible", ["restaurant", b], details);
    pairs.add(JSON.stringify([a, b]));
    // Validate pair-specific provenance without creating redundant activity edges.
    for (const id of r.origin_place_ids)
      check(
        t.places.some((p) => p.id === id),
        "origen inexistente",
      );
    for (const id of r.context_ids)
      check(
        food_contexts.some(
          (c) =>
            c.id === id &&
            c.activity_ids.includes(a) &&
            c.restaurant_ids.includes(b),
        ),
        "contexto incompatible",
      );
    if (r.event_id != null)
      check(
        t.events.some((e) => e.id === r.event_id && e.restaurant_id === b),
        "evento incompatible",
      );
  }
  for (const a of t.activities)
    for (const id of a.restaurant_ids)
      check(pairs.delete(JSON.stringify([a.id, id])), "falta compatibilidad");
  check(!pairs.size, "compatibilidades adicionales");
}
