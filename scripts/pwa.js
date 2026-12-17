import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function workerSource(dir) {
  const template = readFileSync(
    new URL("./sw.template.js", import.meta.url),
    "utf8",
  );
  const files = readdirSync(dir, { recursive: true })
    .sort()
    .filter((path) =>
      /^(index\.html|manifest\.webmanifest|brand\/[\w-]+\.(png|svg|ico)|assets\/[\w-]+\.(js|css|woff2))$/.test(
        path,
      ),
    );
  const assets = files.map((path) => [
    path,
    "sha256-" +
      createHash("sha256")
        .update(readFileSync(join(dir, path)))
        .digest("base64"),
  ]);
  const json = JSON.stringify(assets);
  const version = createHash("sha256")
    .update(template)
    .update(json)
    .digest("hex");
  return template.replace("__VERSION__", version).replace("__ASSETS__", json);
}
