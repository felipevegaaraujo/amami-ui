import { defineConfig } from "vitest/config";
import { demosPlugin } from "./site/demos-plugin.ts";

export default defineConfig({
  plugins: [demosPlugin()],
  test: { environment: "jsdom", include: ["tests/**/*.test.tsx"], setupFiles: ["tests/setup.ts"] },
});
