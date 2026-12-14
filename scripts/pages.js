import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, lstatSync } from "node:fs";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  process.env;
if (
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url ?? "") ||
  !/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key ?? "")
) {
  throw Error(
    "Revisa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en las variables de Actions",
  );
}
execFileSync("npm", ["run", "build"], { stdio: "inherit" });

// Permit only the static files emitted for this app. Fail closed on new file types.
const html = readFileSync("dist/index.html", "utf8");
let configured = false;
for (const path of readdirSync("dist", { recursive: true })) {
  const stat = lstatSync("dist/" + path);
  if (path === "assets" && stat.isDirectory()) continue;
  if (
    !stat.isFile() ||
    (path !== "index.html" &&
      (!/^assets\/[\w-]+\.(js|css)$/.test(path) ||
        !html.includes('"./' + path + '"')))
  ) {
    throw Error("Archivo inesperado en dist");
  }
  const body = readFileSync("dist/" + path, "utf8");
  if (
    /sb_secret_[\w-]+|postgres(?:ql)?:\/\/|eyJ[\w-]+\.[\w-]+\.[\w-]+|-----BEGIN [\w ]*PRIVATE KEY-----/.test(
      body,
    )
  ) {
    throw Error("Posible credencial en dist");
  }
  if (path.endsWith(".js") && body.includes(url) && body.includes(key))
    configured = true;
}
if (!configured)
  throw Error(
    "El cliente compilado no contiene la configuración pública esperada",
  );
