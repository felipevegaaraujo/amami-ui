import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { demosPlugin } from "./demos-plugin.ts";

export default defineConfig({
  base: "./",
  plugins: [react(), demosPlugin()],
  server: { hmr: { overlay: false } },
  build: { outDir: process.env.OUT ?? "../dist", emptyOutDir: true },
});
