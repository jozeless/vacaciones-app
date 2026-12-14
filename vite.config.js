import { defineConfig } from "vite";
export default defineConfig({
  root: "src",
  base: "./",
  envDir: "..",
  publicDir: "public",
  server: {
    fs: { deny: ["**/.env*", "**/private/**", "**/.git/**", "**/*.{pem,crt}"] },
  },
  build: { outDir: "../dist", emptyOutDir: true },
});
