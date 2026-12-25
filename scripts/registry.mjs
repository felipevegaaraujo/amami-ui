// Writes a shadcn registry item per component to registry/<name>.json.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const check = process.argv.includes("--check");
mkdirSync(new URL("registry/", root), { recursive: true });
let stale = 0;
let total = 0;
const write = (path, data) => {
  const url = new URL(path, root);
  const text = JSON.stringify(data, null, 2) + "\n";
  if (existsSync(url) && readFileSync(url, "utf8") === text) return;
  stale++;
  if (check) console.error(`out of date: ${path}`);
  else writeFileSync(url, text);
};
const items = [];
for (const dir of ["components", "blocks", "illustrations", "motion"]) {
  for (const file of readdirSync(new URL(`${dir}/`, root)).filter((f) => f.endsWith(".tsx")).sort()) {
    const name = file.slice(0, -4);
    const title = name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
    const meta = { name, type: "registry:ui", title };
    const content = readFileSync(new URL(`${dir}/${file}`, root), "utf8");
    write(`registry/${name}.json`, {
      $schema: "https://ui.shadcn.com/schema/registry-item.json", ...meta,
      files: [{ path: `${dir}/${file}`, type: "registry:ui", target: `components/ui/${file}`, content }],
    });
    items.push({ ...meta, files: [{ path: `${dir}/${file}`, type: "registry:ui" }] });
    total++;
  }
}
write("registry/registry.json", {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "amami-ui", homepage: "https://github.com/felipevegaaraujo/amami-ui", items,
});
console.log(`${total} items, ${stale} ${check ? "out of date" : "written"}`);
if (check && stale) process.exit(1);
