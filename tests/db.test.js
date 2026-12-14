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
test("convivencia, migración, reimportación, RLS y reversión", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon;create role authenticated;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
grant usage on schema auth to authenticated;`);
  const [x, y, z, outsider] = Array.from({ length: 4 }, () => randomUUID());
  const migration = read("supabase/migrations/202612140001_foundation.sql");
  const inspect = read("supabase/inspect.sql");
  await db.query("insert into auth.users values($1),($2),($3),($4)", [
    x,
    y,
    z,
    outsider,
  ]);
  await db.exec(read("tests/shared.sql"));
  await db.query(
    "insert into public.kb_training_sessions(user_id) values($1)",
    [outsider],
  );
  await db.query("insert into public.kb_weekly_plan(user_id) values($1)", [
    outsider,
  ]);
  const snapshot = async () =>
    Promise.all(
      [
        "select * from public.kb_training_sessions",
        "select * from public.kb_weekly_plan",
        "select * from public.records",
        "select * from pg_policies where schemaname='public' and left(tablename,3)='kb_' order by policyname",
        "select oid,relname,relacl,relrowsecurity from pg_class where relnamespace='public'::regnamespace and left(relname,4)<>'vac_' order by oid",
        "select oid,pg_get_functiondef(oid) from pg_proc where pronamespace='public'::regnamespace and left(proname,3)='kb_' order by oid",
        "select oid,pg_get_triggerdef(oid) from pg_trigger where left(tgname,3)='kb_' order by oid",
      ].map(async (sql) => (await db.query(sql)).rows),
    );
  const before = await snapshot();
  await db.exec(inspect);
  // El acceso heredado a TRUNCATE ignora RLS. El fallo debe revertir todo el DDL.
  await db.exec(
    "create role shared_writer; grant shared_writer to authenticated; alter default privileges in schema public grant truncate on tables to shared_writer",
  );
  await assert.rejects(db.exec(migration), /Permiso inesperado/);
  await db.exec("rollback");
  assert.equal(
    (await db.query("select to_regclass('public.vac_trips') as id")).rows[0].id,
    null,
  );
  await db.exec(
    "alter default privileges in schema public revoke truncate on tables from shared_writer",
  );
  await db.exec(migration);
  assert.deepEqual(await snapshot(), before);
  await db.exec(inspect);
  await assert.rejects(db.exec(migration), /Conflicto vac_/);
  await db.exec("rollback");

  const query = async (sql, ...args) => (await db.query(sql, args)).rows;
  const count = async (table) =>
    Number((await query("select count(*) n from " + table))[0].n);
  const data = catalog(fixture);
  const a = await load(db, data),
    b = await load(db, { ...data, slug: "other" });
  assert.equal(await load(db, data), a);
  assert.equal(await count("public.vac_records"), 4);
  assert.equal(await count("public.vac_links"), 2);

  await query(
    "insert into public.vac_trip_members values($1,$2),($1,$3),($4,$5)",
    a,
    x,
    y,
    b,
    z,
  );
  const [first, second] = await query(
    "select distinct on(trip_id) trip_id,id from public.vac_records",
  );
  await assert.rejects(
    query(
      "insert into public.vac_links values($1,$2,'test',$3)",
      first.trip_id,
      first.id,
      second.id,
    ),
    { code: "23503" },
  );
  await db.exec("set role anon");
  const tables = [
    "public.vac_trips",
    "public.vac_trip_members",
    "public.vac_records",
    "public.vac_links",
  ];
  for (const name of tables)
    await assert.rejects(count(name), { code: "42501" });
  await db.exec("set role authenticated");
  await query("select set_config('request.jwt.claim.sub',$1,false)", outsider);
  for (const name of tables) assert.equal(await count(name), 0);
  assert.equal(await count("public.kb_training_sessions"), 1);
  assert.equal(await count("public.kb_weekly_plan"), 1);
  await assert.rejects(
    query("insert into public.vac_trip_members values($1,$2)", a, outsider),
    { code: "42501" },
  );
  await assert.rejects(
    query(
      "insert into public.vac_records(trip_id,kind,source_id,data) values($1,'info','x','{}')",
      a,
    ),
    { code: "42501" },
  );
  for (const user of [x, y, z]) {
    await query("select set_config('request.jwt.claim.sub',$1,false)", user);
    assert.equal(await count("public.kb_training_sessions"), 0);
    assert.equal(await count("public.kb_weekly_plan"), 0);
    assert.deepEqual(
      await query("delete from public.kb_training_sessions returning user_id"),
      [],
    );
    const own = user === z ? b : a,
      other = user === z ? a : b;
    assert.deepEqual(await query("select id from public.vac_trips"), [
      { id: own },
    ]);
    assert.equal(await count("public.vac_links"), 1);
    assert.equal(await count("public.vac_records"), 2);
    assert.equal(
      (await query("update public.vac_records set data='{}' returning id"))
        .length,
      2,
    );
    assert.equal(
      (
        await query(
          "delete from public.vac_records where trip_id=$1 returning id",
          other,
        )
      ).length,
      0,
    );
    await assert.rejects(
      query(
        "insert into public.vac_records(trip_id,kind,source_id,data) values($1,'info','x','{}')",
        other,
      ),
      { code: "42501" },
    );
    await assert.rejects(
      query("insert into public.vac_trip_members values($1,$2)", other, user),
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
      Array.from({ length: 14 }, (_, i) => {
        const date = new Date(travel?.trip.start_date ?? trip.days[0].date);
        date.setUTCDate(date.getUTCDate() + i);
        return date.toISOString().slice(0, 10);
      }),
    );
    for (let i = 0; i < 2; i++) {
      await load(db, real);
      assert.equal(await count("public.vac_records"), 4 + real.records.length);
      assert.equal(await count("public.vac_links"), 2 + real.links.length);
    }
    if (travel) {
      assert.equal(
        await count("public.vac_links where relation='compatible'"),
        177,
      );
      await assert.rejects(
        load(db, catalog({ slug: trip.slug, name: "partial", food })),
        /parcial/,
      );
      assert.equal(await count("public.vac_records"), 4 + real.records.length);
    }
    t.diagnostic("Importación privada doble verificada");
  }
  assert.deepEqual(await snapshot(), before);
  const revert = read("supabase/revert.sql");
  await assert.rejects(db.exec(revert), /Revisar OID/);
  await db.exec("rollback");
  const ids = await query(
    "select 'public.vac_links'::regclass::oid l,'public.vac_records'::regclass::oid r,'public.vac_trip_members'::regclass::oid m,'public.vac_trips'::regclass::oid t",
  );
  const approved = revert.replace(
    "[0,0,0,0]",
    JSON.stringify(Object.values(ids[0])),
  );
  await db.exec(approved);
  assert.ok(await count("public.vac_trips"));
  await db.exec(approved.replace(/rollback;\s*$/, "commit;"));
  assert.equal(
    (
      await query(
        "select count(*)::int n from pg_class where relnamespace='public'::regnamespace and left(relname,4)='vac_'",
      )
    )[0].n,
    0,
  );
  assert.deepEqual(await snapshot(), before);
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
