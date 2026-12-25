// Writes a shadcn registry item per component to registry/<name>.json, and the component list in README.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const check = process.argv.includes("--check");
mkdirSync(new URL("registry/", root), { recursive: true });
let stale = 0;
let total = 0;
const write = (path, data) => {
  const url = new URL(path, root);
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n";
  if (existsSync(url) && readFileSync(url, "utf8") === text) return;
  stale++;
  if (check) console.error(`out of date: ${path}`);
  else writeFileSync(url, text);
};
// Names and descriptions come from the demo site
const read = (path) => readFileSync(new URL(path, root), "utf8");
const groups = [...read("site/groups.ts").matchAll(/id: "(\w+)", label: "([^"]+)"/g)].map(([, id, label]) => ({
  label,
  demos: [...read(`site/demos/${id}.tsx`).matchAll(/slug: "([^"]+)",\s*name: "([^"]+)",\s*about:\s*"((?:[^"\\]|\\.)*)"/g)]
    .map(([, slug, name, about]) => ({ slug, name, about: JSON.parse(`"${about}"`) })),
}));
const known = new Map(groups.flatMap((g) => g.demos).map((d) => [d.slug, d]));
const items = [];
for (const dir of ["components", "blocks", "illustrations", "motion"]) {
  for (const file of readdirSync(new URL(`${dir}/`, root)).filter((f) => f.endsWith(".tsx")).sort()) {
    const name = file.slice(0, -4);
    const demo = dir === "components" ? known.get(name) : undefined;
    if (dir === "components" && !demo) throw new Error(`${name} has no demo, or one this script cannot read`);
    const title = demo?.name ?? name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
    const meta = { name, type: "registry:ui", title, ...(demo && { description: demo.about }) };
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
const list = groups.map((g) => `### ${g.label}\n\n${g.demos.map((d) => `- [${d.name}](./components/${d.slug}.tsx): ${d.about}`).join("\n")}`).join("\n\n");
write("README.md", read("README.md").replace(/(<!-- list -->)[\s\S]*(<!-- end -->)/, (_, a, b) => `${a}\n${list}\n${b}`));
console.log(`${total} items, ${stale} ${check ? "out of date" : "written"}`);
if (check && stale) process.exit(1);
