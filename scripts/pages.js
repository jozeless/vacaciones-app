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
const required = new Set([
  "manifest.webmanifest",
  "brand/apple-touch-icon.png",
  "brand/favicon-16.png",
  "brand/favicon-32.png",
  "brand/favicon-48.png",
  "brand/favicon.ico",
  "brand/favicon.svg",
  "brand/icon-192.png",
  "brand/icon-512.png",
  "brand/icon-maskable-192.png",
  "brand/icon-maskable-512.png",
  "brand/inter-LICENSE.txt",
  "brand/jetbrains-mono-LICENSE.txt",
  "brand/logo-full-transparent.png",
  "brand/logo-symbol.svg",
]);
let configured = false;
for (const path of readdirSync("dist", { recursive: true })) {
  const stat = lstatSync("dist/" + path);
  if (["assets", "brand"].includes(path) && stat.isDirectory()) continue;
  if (
    !stat.isFile() ||
    (!required.delete(path) &&
      path !== "index.html" &&
      !/^assets\/(inter|jetbrains-mono)-latin-wght-normal-[\w-]+\.woff2$/.test(
        path,
      ) &&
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
if (required.size) throw Error("Faltan recursos de marca en dist");
if (!configured)
  throw Error(
    "El cliente compilado no contiene la configuración pública esperada",
  );
