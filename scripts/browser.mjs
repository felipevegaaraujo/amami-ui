// Loads the built demo at three widths in both themes: contrast (axe), overflow, console errors.
// node scripts/browser.mjs [screenshot folder]. OUT picks the build, GROUP and ONLY narrow what is loaded.
import { createReadStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const dist = process.env.OUT ? resolve(process.env.OUT) : fileURLToPath(new URL("../dist", import.meta.url));
const axe = readFileSync(new URL("../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
const list = readFileSync(new URL("../site/groups.ts", import.meta.url), "utf8");
const groups = process.env.GROUP ? [process.env.GROUP] : [...list.matchAll(/id: "(\w+)"/g)].map((m) => m[1]);
const only = process.env.ONLY?.split(",") ?? [""];
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff" };
const server = createServer((req, res) => {
  const path = join(dist, normalize(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!path.startsWith(dist) || !existsSync(path)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const problems = [];
let seen = 0;

async function visit(group, slug, width, theme) {
  const at = `${group} ${width} ${theme}`;
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.on("console", (m) => m.type() === "error" && !m.text().includes("favicon") && !m.text().includes("404") && problems.push(`${at}: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${at}: ${e.message}`));
  await page.goto(`${url}?theme=${theme}&group=${group}${slug && `&only=${slug}`}`);
  await page.locator(".spec").last().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const { count, wide } = await page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
    const roots = document.querySelectorAll(".spec > .ami, .spec > * .ami:not(.ami .ami)");
    // Content inside a scroller may be wider than its component
    const scrolls = (n, root) => { for (let p = n.parentElement; p && p !== root.parentElement; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true; return false; };
    for (const root of roots) {
      const box = root.getBoundingClientRect();
      for (const n of root.querySelectorAll("*")) {
        const r = n.getBoundingClientRect();
        if (r.width > 1 && (r.right > box.right + 1 || r.left < box.left - 1) && !n.closest(".ami-sr, .ami-pop, svg *") && !scrolls(n, root)) { out.push(`${n.className || n.tagName} sticks out of ${root.className}`); break; }
      }
    }
    return { count: document.querySelectorAll(".spec").length, wide: out };
  });
  seen += count;
  problems.push(...wide.map((w) => `${at}: ${w}`));
  await page.evaluate(axe);
  const found = await page.evaluate(async () => (await window.axe.run(document)).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target} ${n.any[0]?.message ?? n.all[0]?.message ?? ""}`)));
  problems.push(...found.map((f) => `${at}: ${f}`));
  if (shots) await page.addStyleTag({ content: ".bar { position: static !important; }" });
  if (shots) for (const spec of await page.locator(".spec").all()) {
    await spec.screenshot({ path: join(shots, `${await spec.getAttribute("id")}-${width}-${theme}.png`) });
  }
  await page.close();
}

const jobs = groups.flatMap((g) => only.flatMap((s) => [320, 760, 1280].flatMap((w) => ["light", "dark"].map((t) => [g, s, w, t]))));
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await visit(...job).catch((e) => problems.push(`${job.join(" ")}: ${e.message}`));
}));
// Once more with motion on: every entrance must play once its component is scrolled to
const waiting = [...groups];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let group = waiting.shift(); group; group = waiting.shift()) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on("pageerror", (e) => problems.push(`${group} with motion: ${e.message}`));
    if (process.env.SLOW) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW) });
    await page.goto(`${url}?theme=light&group=${group}`);
    await page.locator(".spec").last().waitFor();
    for (const spec of await page.locator(".spec").all()) {
      const unseen = spec.locator("[data-unseen]");
      const played = async () => {
        for (let left = 100; left; left--) {
          const next = unseen.first();
          if (!(await unseen.count())) return true;
          await next.evaluate((n) => n.scrollIntoView({ block: "center", behavior: "instant" }), null, { timeout: 1000 }).catch(() => {});
          await page.waitForTimeout(50);
        }
        return false;
      };
      if (!(await played())) problems.push(`${group} with motion: entrance never played in ${await spec.getAttribute("id")}`);
    }
    await page.close();
  }
}));
await browser.close();
server.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : `no problems in ${seen / 6} components`);
process.exit(problems.length ? 1 : 0);
