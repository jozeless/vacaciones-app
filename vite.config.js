import { workerSource } from "./scripts/pwa.js";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
export default defineConfig({
  plugins: [
    {
      name: "travel-buddies-worker",
      apply: "build",
      writeBundle({ dir }) {
        writeFileSync(join(dir, "sw.js"), workerSource(dir));
      },
    },
  ],
  root: "src",
  base: "./",
  envDir: "..",
  publicDir: "public",
  server: {
    fs: { deny: ["**/.env*", "**/private/**", "**/.git/**", "**/*.{pem,crt}"] },
  },
  build: { outDir: "../dist", emptyOutDir: true },
});
