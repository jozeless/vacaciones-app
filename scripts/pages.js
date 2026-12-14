import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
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
const assets = new Map();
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
  if (path !== "index.html") assets.set("./" + path, body);
  if (path.endsWith(".js") && body.includes(url) && body.includes(key))
    configured = true;
}
if (!configured)
  throw Error(
    "El cliente compilado no contiene la configuración pública esperada",
  );

// Pages receives one file. Refuse a changed Vite layout instead of publishing a broken app.
function inline(path, tag) {
  const body = assets.get(path);
  if (!body || /<\/(script|style)\b|sourceMappingURL=/i.test(body))
    throw Error("Revisa los recursos antes de integrarlos en el HTML");
  assets.delete(path);
  return tag === "script"
    ? `<script type="module">${body}</script>`
    : `<style>${body}</style>`;
}
const page = html
  .replace(
    /<script type="module" crossorigin src="([^"]+\.js)"><\/script>/,
    (_, path) => inline(path, "script"),
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+\.css)">/,
    (_, path) => inline(path, "style"),
  );
if (
  assets.size ||
  !page.includes('<script type="module">') ||
  !page.includes("<style>")
)
  throw Error("La compilación necesita recursos adicionales");
writeFileSync("dist/index.html", page);
console.log(
  "Publicar únicamente dist/index.html · SHA-256",
  createHash("sha256").update(page).digest("hex"),
);
