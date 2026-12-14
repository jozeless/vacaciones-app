import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("RPC propuesta: solo un miembro puede crear un viaje, una sola vez", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon;create role authenticated;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
 grant usage on schema auth to authenticated;`);
  for (const file of [
    "migrations/202612140001_foundation",
    "proposals/vac_create_trip",
  ])
    await db.exec(readFileSync("supabase/" + file + ".sql", "utf8"));
  const actor = randomUUID(),
    stranger = randomUUID(),
    request = randomUUID();
  await db.query("insert into auth.users values($1),($2)", [actor, stranger]);
  await db.query(
    "with t as (insert into public.vac_trips(slug,name) values('seed','Seed') returning id) insert into public.vac_trip_members select id,$1 from t",
    [actor],
  );
  const create = async () =>
    (
      await db.query(
        "select public.vac_create_trip($1,'Demo','UTC','UTC','EUR') as id",
        [request],
      )
    ).rows[0].id;
  const login = async (id) =>
    db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.exec("set role anon");
  await assert.rejects(create(), { code: "42501" });
  await db.exec("set role authenticated");
  await login(stranger);
  await assert.rejects(create(), { code: "42501" });
  await login(actor);
  const id = await create();
  assert.equal(await create(), id);
  assert.deepEqual(
    (
      await db.query(
        "select t.id,m.user_id from public.vac_trips t join public.vac_trip_members m on m.trip_id=t.id join public.vac_records r on r.trip_id=t.id where r.source_id='travel-v1'",
      )
    ).rows,
    [{ id, user_id: actor }],
  );
  await login(stranger);
  assert.equal(
    (await db.query("select * from public.vac_trips")).rows.length,
    0,
  );
});
