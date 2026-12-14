import { readLibraries } from "../scripts/travel.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { catalog } from "../scripts/catalog.js";
import { load } from "../scripts/load.js";
const read = (p) => readFileSync(p, "utf8");
const fixture = {
  slug: "demo",
  name: "Demo",
  records: ["restaurant", "activity"].map((kind) => ({
    kind,
    id: "a",
    data: {},
  })),
  links: [
    {
      from: ["activity", "a"],
      relation: "compatible",
      to: ["restaurant", "a"],
    },
  ],
};
test("duplicados, compatibilidad y referencias", () => {
  assert.throws(
    () =>
      catalog({ ...fixture, records: fixture.records.concat(fixture.records) }),
    /Duplicado/,
  );
  assert.throws(
    () => catalog({ ...fixture, records: fixture.records.slice(1) }),
    /inexistente/,
  );
  assert.throws(
    () =>
      catalog({
        ...fixture,
        links: [{ ...fixture.links[0], to: ["activity", "a"] }],
      }),
    /Compatibilidad/,
  );
});
test("migración, reimportación y RLS", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon;create role authenticated;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
grant usage on schema auth to authenticated;`);
  await db.exec(read("supabase/migrations/202612140001_foundation.sql"));
  const query = async (sql, ...args) => (await db.query(sql, args)).rows;
  const count = async (table) =>
    Number((await query("select count(*) n from " + table))[0].n);
  const data = catalog(fixture);
  const a = await load(db, data),
    b = await load(db, { ...data, slug: "other" });
  assert.equal(await load(db, data), a);
  assert.equal(await count("records"), 4);
  assert.equal(await count("links"), 2);
  const [x, y, z] = Array.from({ length: 3 }, () => randomUUID());
  await query("insert into auth.users values($1),($2),($3)", x, y, z);
  await query(
    "insert into trip_members values($1,$2),($1,$3),($4,$5)",
    a,
    x,
    y,
    b,
    z,
  );
  const [first, second] = await query(
    "select distinct on(trip_id) trip_id,id from records",
  );
  await assert.rejects(
    query(
      "insert into links values($1,$2,'test',$3)",
      first.trip_id,
      first.id,
      second.id,
    ),
    { code: "23503" },
  );
  await db.exec("set role anon");
  await assert.rejects(count("trips"), { code: "42501" });
  await db.exec("set role authenticated");
  for (const user of [x, y, z]) {
    await query("select set_config('request.jwt.claim.sub',$1,false)", user);
    const own = user === z ? b : a,
      other = user === z ? a : b;
    assert.deepEqual(await query("select id from trips"), [{ id: own }]);
    assert.equal(await count("links"), 1);
    assert.equal(await count("records"), 2);
    assert.equal(
      (await query("update records set data='{}' returning id")).length,
      2,
    );
    assert.equal(
      (await query("delete from records where trip_id=$1 returning id", other))
        .length,
      0,
    );
    await assert.rejects(
      query(
        "insert into records(trip_id,kind,source_id,data) values($1,'info','x','{}')",
        other,
      ),
      { code: "42501" },
    );
    await assert.rejects(
      query("insert into trip_members values($1,$2)", other, user),
      { code: "42501" },
    );
  }
  await db.exec("reset role");
  if (process.env.TRIP_FILE) {
    const trip = JSON.parse(read(process.env.TRIP_FILE));
    const libs = readLibraries(process.env.FOOD_FILE, process.env.TRAVEL_FILE);
    const { food, travel } = libs;
    const real = catalog({ ...trip, ...libs });
    if (travel) {
      for (const [kind, total] of Object.entries({
        restaurant: 66,
        activity: 36,
        route: 58,
        mode: 12,
        flight: 4,
        hotel: 4,
        place: 68,
        event: 10,
        day: 14,
      }))
        assert.equal(
          real.records.filter((r) => r.kind === kind).length,
          total,
          kind,
        );
      assert.equal(
        real.links.filter((l) => l.relation === "compatible").length,
        175,
      );
      assert.equal(
        real.links.filter(
          (l) => l.from[0] === "anchor" && l.relation === "resolves",
        ).length,
        42,
      );
    }
    assert.equal(food.restaurants.length, 66);
    assert.deepEqual(
      trip.days.map((d) => d.date),
      Array.from({ length: 14 }, (_, i) => "2026-12-" + (17 + i)),
    );
    for (let i = 0; i < 2; i++) {
      await load(db, real);
      assert.equal(await count("records"), 4 + real.records.length);
      assert.equal(await count("links"), 2 + real.links.length);
    }
    if (travel) {
      assert.equal(await count("links where relation='compatible'"), 177);
      await assert.rejects(
        load(db, catalog({ slug: trip.slug, name: "partial", food })),
        /parcial/,
      );
      assert.equal(await count("records"), 4 + real.records.length);
    }
    t.diagnostic("Importación privada doble verificada");
  }
});
test("Food v1 y bloques libres", () => {
  const food = {
    schema_version: 1,
    restaurants: [
      {
        id: "r",
        name: "Restaurante",
        nearby_activities: [{ activity_id: "p", name: "Parque" }],
      },
    ],
  };
  const meal = {
    label: "Cena",
    status: "planned",
    type: "meal",
    ref: ["restaurant", "r"],
  };
  const day = {
    date: "2030-01-01",
    city: "Demo",
    timezone: "UTC",
    blocks: { morning: [], afternoon: [], night: [meal] },
  };
  const run = () => catalog({ slug: "demo", name: "Demo", food, days: [day] });
  assert.equal(run().records.filter((r) => r.kind === "slot").length, 1);
  assert.equal(run().links.filter((l) => l.relation === "near").length, 1);
  meal.ref[1] = "missing";
  assert.throws(run, /inexistente/);
  meal.ref = null;
  assert.throws(run, /gastronómica/);
  meal.status = "pending";
  assert.equal(
    run().links.some((l) => l.relation === "uses"),
    false,
  );
});
test("Travel v1 valida origen, referencias, precios, compatibilidad y escalas", () => {
  const slug = "demo",
    hash = "a".repeat(64);
  const food = {
    schema_version: 1,
    restaurants: [{ id: "r", name: "Restaurante" }],
  };
  const activity = {
    id: "a",
    trip_id: slug,
    restaurant_ids: ["r"],
    price_child: 0,
  };
  const flight = {
    id: "f",
    trip_id: slug,
    departure_local: "2030-01-01T10:00:00+01:00",
    arrival_local: "2030-01-01T10:30:00Z",
    origin_timezone: "Europe/Madrid",
    destination_timezone: "UTC",
    duration_min: 90,
  };
  const travel = {
    schema_name: "travel_libraries",
    schema_version: 1,
    trip_id: slug,
    trip: { id: slug },
    activities: [activity],
    flights: [flight],
    hotels: [],
    events: [],
    places: [],
    transport: [],
    sources: [],
    pending_verification: [],
    id_mapping: [],
    relations: {
      food_catalog: {
        schema_version: 1,
        restaurants: 1,
        sha256: hash,
        trip_id: slug,
      },
      food_contexts: [],
      activity_restaurants: [
        {
          trip_id: slug,
          activity_id: "a",
          restaurant_id: "r",
          origin_place_ids: [],
          context_ids: [],
        },
      ],
    },
  };
  const run = (foodHash = hash) =>
    catalog({ slug, name: "Demo", food, foodHash, travel });
  assert.equal(
    run().links.filter((l) => l.relation === "compatible").length,
    1,
  );
  assert.throws(() => run("alterado"), /SHA-256/);
  for (const [row, key, value, message] of [
    [flight, "origin_timezone", "UTC", /desfase/],
    [flight, "connection_from_flight_id", "missing", /escala/],
    [activity, "trip_id", "other", /otro viaje/],
    [activity, "price_child", -1, /precio/],
    [activity, "restaurant_ids", [], /adicionales/],
    [activity, "place_id", "missing", /inexistente/],
  ]) {
    const old = row[key];
    row[key] = value;
    assert.throws(() => run(), message);
    row[key] = old;
  }
});
