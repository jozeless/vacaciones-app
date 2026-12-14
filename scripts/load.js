export async function load(db, { slug, name, records, links }) {
  await db.query("begin");
  try {
    const {
      rows: [{ id }],
    } = await db.query(
      "insert into public.vac_trips(slug,name) values($1,$2) on conflict(slug) do update set name=excluded.name returning id",
      [slug, name],
    );
    if (records.some((r) => r.kind === "info" && r.id === "food-v1")) {
      const current = await db.query(
        "select source_id from public.vac_records where trip_id=$1 and kind='info' and source_id in ('food-v1','travel-v1')",
        [id],
      );
      const complete = (rows) => rows.some((r) => r === "travel-v1");
      if (
        current.rows.length &&
        complete(current.rows.map((r) => r.source_id)) !==
          complete(records.filter((r) => r.kind === "info").map((r) => r.id))
      )
        throw Error(
          "No mezcles la carga parcial con Travel. Revisa la carga anterior en una copia aislada.",
        );
    }
    await db.query(
      `insert into public.vac_records(trip_id,kind,source_id,data)
select $1,kind,id,data from jsonb_to_recordset($2::jsonb) as r(kind text,id text,data jsonb)
on conflict(trip_id,kind,source_id) do update set data=excluded.data`,
      [id, JSON.stringify(records)],
    );
    const result = await db.query(
      `insert into public.vac_links(trip_id,origin,relation,target,data)
select $1,a.id,e.relation,b.id,e.data from jsonb_to_recordset($2::jsonb) as e("from" jsonb,relation text,"to" jsonb,data jsonb)
join public.vac_records a on a.trip_id=$1 and a.kind=e."from"->>0 and a.source_id=e."from"->>1
join public.vac_records b on b.trip_id=$1 and b.kind=e."to"->>0 and b.source_id=e."to"->>1
on conflict(trip_id,origin,relation,target) do update set data=excluded.data
returning origin`,
      [id, JSON.stringify(links)],
    );
    if (result.rows.length !== links.length) throw Error("Enlaces incompletos");
    await db.query("commit");
    return id;
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}
