import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** `virtual:demos` loads site/demos/*.tsx; GROUP=<id> narrows it to one file. */
export function demosPlugin(): Plugin {
  const dir = fileURLToPath(new URL("./demos/", import.meta.url));
  return {
    name: "amami-demos",
    resolveId: (id) => (id === "virtual:demos" ? "\0virtual:demos" : null),
    load(id) {
      if (id !== "\0virtual:demos") return null;
      const names = readdirSync(dir).filter((f) => f.endsWith(".tsx")).map((f) => f.slice(0, -4));
      const picked = names.filter((n) => !process.env.GROUP || n === process.env.GROUP);
      return `export const load = {${picked.map((n) => `${JSON.stringify(n)}: () => import(${JSON.stringify(`${dir}${n}.tsx`)})`).join(",")}};`;
    },
  };
}
