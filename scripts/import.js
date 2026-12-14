import { readLibraries } from "./travel.js";
import { readFileSync } from "node:fs";
import pg from "pg";
import { catalog } from "./catalog.js";
import { load } from "./load.js";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
try {
  const [mode, path, food, travel, ...extra] = process.argv.slice(2);
  if (!["--dry-run", "--apply"].includes(mode) || !path || extra.length)
    throw Error("Uso: --dry-run|--apply viaje.json [food.json [travel.json]]");
  const input = read(path);
  if ("travel" in input || "foodHash" in input)
    throw Error("Usa archivos separados para verificar Food y Travel");
  if (food) Object.assign(input, readLibraries(food, travel));
  const data = catalog(input);
  console.log(
    mode,
    data.slug,
    Object.fromEntries(
      Object.entries(Object.groupBy(data.records, (r) => r.kind)).map(
        ([k, v]) => [k, v.length],
      ),
    ),
    {
      links: data.links.length,
      compatible: data.links.filter((l) => l.relation === "compatible").length,
    },
  );
  if (mode === "--apply") {
    if (!process.env.DATABASE_URL) throw Error("Falta DATABASE_URL");
    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    try {
      await db.connect();
      console.log("Importado", await load(db, data));
    } finally {
      await db.end();
    }
  }
} catch (e) {
  console.error(
    "Error de importación",
    e.message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[conexión]"),
  );
  process.exitCode = 1;
}
