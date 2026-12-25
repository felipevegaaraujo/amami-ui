import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "../theme/amami.css";
import "./site.css";
import { createRoot } from "react-dom/client";
import { load } from "virtual:demos";
import { App } from "./app";
import { groups } from "./groups";

const loaded = await Promise.all(
  groups.filter((g) => load[g.id]).map(async (g) => ({
    ...g,
    demos: await load[g.id]().then((m) => m.demos, (error) => { console.error(`${g.id}:`, error); return []; }),
  })),
);
createRoot(document.getElementById("root")!).render(<App groups={loaded.filter((g) => g.demos.length)} />);
