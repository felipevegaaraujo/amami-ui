import { useState } from "react";
import { demos } from "./demos";

const REPO = "https://github.com/felipevegaaraujo/amami-ui";

export function App() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };
  return (
    <>
      <header className="top">
        <div className="top__in">
          <div>
            <h1>amami-ui</h1>
            <p>React components that show what agents do. One file each, no dependencies.</p>
          </div>
          <nav aria-label="Site">
            <a href={REPO}>GitHub</a>
            <button type="button" onClick={flip}>{theme === "dark" ? "Light" : "Dark"} mode</button>
          </nav>
        </div>
      </header>
      <div className="page">
        <nav className="index" aria-label="Components">
          <ul>{demos.map((d) => <li key={d.slug}><a href={`#${d.slug}`}>{d.name}</a></li>)}</ul>
        </nav>
        <main>
          {demos.map(({ slug, name, about, Demo }) => (
            <section key={slug} id={slug} className="spec">
              <h2><a href={`${REPO}/blob/main/components/${slug}.tsx`}>{name}</a></h2>
              <p>{about}</p>
              <Demo />
            </section>
          ))}
        </main>
      </div>
      <footer className="end">MIT. Forked from <a href="https://github.com/flohoeller/affectui">affectui</a> by Florian Höller; the components on this page are written for amami-ui.</footer>
    </>
  );
}
