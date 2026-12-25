// Copies the shared regions a component names into its amami:shared block. Name components to limit it to those.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const check = process.argv.includes("--check");
const only = process.argv.slice(2).filter((a) => a !== "--check");
const shared = readFileSync(new URL("base/shared.tsx", root), "utf8");
const regions = Object.fromEntries(
  [...shared.matchAll(/\/\/ #region (\w+)\n([\s\S]*?)\/\/ #endregion/g)].map((m) => [m[1], m[2].trim()]),
);
let stale = 0;
for (const name of readdirSync(new URL("components/", root)).filter((f) => f.endsWith(".tsx") && (!only.length || only.includes(f.slice(0, -4))))) {
  const url = new URL(`components/${name}`, root);
  const before = readFileSync(url, "utf8");
  const after = before.replace(
    /(\/\* amami:shared ([\w ]+?) \*\/)[\s\S]*?(\/\* amami:end \*\/)/,
    (_, open, names, close) => {
      const body = names.replace("format", "count money ago").split(" ").map((n) => {
        if (!regions[n]) throw new Error(`${name}: no shared region "${n}"`);
        return regions[n];
      });
      return `${open}\n${body.join("\n\n")}\n${close}`;
    },
  );
  if (after === before) continue;
  stale++;
  if (check) console.error(`out of sync: components/${name}`);
  else writeFileSync(url, after);
}
console.log(check ? `${stale} out of sync` : `${stale} updated`);
if (check && stale) process.exit(1);
