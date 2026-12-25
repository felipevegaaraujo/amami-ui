import { Component, useEffect, useState, type ReactNode } from "react";
import type { Demo } from "./groups";

const REPO = "https://github.com/felipevegaaraujo/amami-ui";
const params = new URLSearchParams(location.search);

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() { return this.state.failed ? <p role="alert">This demo stopped working. Reload the page to try again.</p> : this.props.children; }
}

export function App({ groups }: { groups: { id: string; label: string; demos: Demo[] }[] }) {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const [find, setFind] = useState("");
  const current = groups.find((g) => g.id === params.get("group")) ?? groups[0];
  const only = params.get("only");
  const shown = current?.demos.filter((d) => !only || d.slug === only) ?? [];
  const query = find.trim().toLowerCase();
  const total = groups.reduce((n, g) => n + g.demos.length, 0);
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, []);

  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };
  const href = (group: string, slug = "") => `?group=${group}${params.has("theme") ? `&theme=${theme}` : ""}${slug && `#${slug}`}`;
  return (
    <>
      <header className="bar">
        <div className="bar__in">
          <a className="bar__name" href="./">amami-ui</a>
          <nav aria-label="Site">
            <button type="button" onClick={flip}>{theme === "dark" ? "Light" : "Dark"} mode</button>
            <a href={REPO}>GitHub</a>
          </nav>
        </div>
      </header>
      <section className="top" aria-label="Introduction">
        <div className="top__in">
          <h1>Show people what your agents do.</h1>
          <p>{total} React components for agent products. One file each, no dependencies, light and dark.</p>
        </div>
      </section>
      <div className="page">
        <nav className="index" aria-label="Components">
          <input type="search" aria-label="Find a component" placeholder="Find a component" value={find} onChange={(e) => setFind(e.target.value)} />
          <ul>
            {groups.map((g) => {
              const items = query ? g.demos.filter((d) => d.name.toLowerCase().includes(query)) : g === current ? g.demos : [];
              if (query && !items.length) return null;
              return (
                <li key={g.id}>
                  <a href={href(g.id)} aria-current={g === current ? "page" : undefined}>{g.label}</a>
                  {items.length > 0 && <ul>{items.map((d) => <li key={d.slug}><a href={g === current ? `#${d.slug}` : href(g.id, d.slug)}>{d.name}</a></li>)}</ul>}
                </li>
              );
            })}
          </ul>
        </nav>
        <main>
          {current && <p className="group">{current.label}</p>}
          {shown.map(({ slug, name, about, Demo }) => (
            <section key={slug} id={slug} className="spec">
              <h2><a href={`${REPO}/blob/main/components/${slug}.tsx`}>{name}</a></h2>
              <p>{about}</p>
              <Guard><Demo /></Guard>
            </section>
          ))}
        </main>
      </div>
      <footer className="end"><p>MIT. Forked from <a href="https://github.com/flohoeller/affectui">affectui</a> by Florian Höller; the components on this page are written for amami-ui.</p></footer>
    </>
  );
}
