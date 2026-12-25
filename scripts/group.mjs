// Checks one demo group on its own: npm run group -- timing [slug,slug] [--shots folder]
// Syncs shared code, then types, tests and the browser run at the same time.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const flag = args.indexOf("--shots");
const shots = flag < 0 ? "" : args.splice(flag, 2)[1];
const [group, slugs] = args;
const all = [...readFileSync(join(root, `site/demos/${group}.tsx`), "utf8").matchAll(/slug: "([\w-]+)"/g)].map((m) => m[1]);
const out = join(tmpdir(), `amami-${group}-${process.pid}`);
const env = { ...process.env, GROUP: group, OUT: out, ...(slugs && { ONLY: slugs }) };
const run = (cmd, argv) => new Promise((done) => {
  let text = "";
  const child = spawn(cmd, argv, { cwd: root, env });
  child.stdout.on("data", (d) => (text += d));
  child.stderr.on("data", (d) => (text += d));
  child.on("close", (code) => done({ code, text: text.trim() }));
});
const bin = (name) => join(root, "node_modules/.bin", name);

// Runs of other groups may be going on: one build and at most three browsers at a time
async function slot(name, size, work) {
  for (;;) {
    for (let i = 0; i < size; i++) {
      const lock = join(tmpdir(), `amami-${name}-${i}`);
      try { mkdirSync(lock); } catch { continue; }
      const free = () => { try { rmdirSync(lock); } catch { /* already free */ } };
      process.once("exit", free);
      try { return await work(); } finally { free(); }
    }
    await new Promise((r) => setTimeout(r, 400));
  }
}
process.on("SIGINT", () => process.exit(1));
process.on("SIGTERM", () => process.exit(1));

const sync = await run("node", ["scripts/sync.mjs", ...all]);
const mine = new RegExp(`^(components/(${all.join("|")})\\.tsx|site/demos/${group}\\.tsx|tests/${group}\\.test\\.tsx)`);
const [types, tests, browser] = await Promise.all([
  run(bin("tsc"), ["--noEmit", "--pretty", "false"]).then(({ text }) => {
    const lines = text.split("\n").filter((l) => mine.test(l));
    return { code: lines.length ? 1 : 0, text: lines.join("\n") };
  }),
  run(bin("vitest"), ["run", "tests/all.test.tsx", `tests/${group}.test.tsx`, "--reporter=dot"]),
  slot("build", 1, () => run(bin("vite"), ["build", "site", "--logLevel", "error"])).then((b) => (b.code ? b : slot("browser", 3, () => run("node", ["scripts/browser.mjs", ...(shots ? [shots] : [])])))),
]);
rmSync(out, { recursive: true, force: true });
let bad = 0;
for (const [name, r] of Object.entries({ sync, types, tests, browser })) {
  if (r.code) bad++;
  console.log(`${r.code ? "FAIL" : "ok  "} ${name}${r.code || name === "browser" ? `\n${r.text.slice(-6000)}` : ""}`);
}
process.exit(bad ? 1 : 0);
