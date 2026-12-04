import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "../styles/home.css";
import ToolIcon from "../components/ToolIcon";
import RecentActivity from "../components/RecentActivity";
import { COPY, STEPS, TOOLS, TRUSTED_LOGOS, TRUST_POINTS } from "../data/tools";

function ToolCard({ tool }) {
  const body = (
    <>
      <span className="bp-card-head">
        <ToolIcon name={tool.icon} title={tool.title} color={tool.color} />
        <span className="bp-card-title">{tool.title}</span>
      </span>
      <span className="bp-card-desc">{tool.desc}</span>
      {!tool.to && <span className="bp-soon">Soon</span>}
    </>
  );
  if (!tool.to) return <div className="bp-card bp-card--soon" aria-disabled="true">{body}</div>;
  return <Link className="bp-card" to={`/${tool.to}`}>{body}</Link>;
}

export default function Home() {
  const [query, setQuery] = useState("");
  const search = useRef(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? TOOLS.filter((t) => (t.title + " " + t.desc).toLowerCase().includes(q)) : TOOLS;
  }, [query]);

  const toTools = () => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("tools")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    search.current?.focus({ preventScroll: true });
  };

  return (
    <main className="bp-page">
      <section className="bp-hero">
        <h1>{COPY.heroTitle}</h1>
        <p>{COPY.heroText}</p>
        <button type="button" className="bp-hero-btn" onClick={toTools}>{COPY.heroButton}</button>
      </section>

      <RecentActivity />

      <section id="tools" className="bp-tools" aria-labelledby="tools-title">
        <h2 id="tools-title">{COPY.toolsTitle}</h2>
        <input ref={search} type="search" className="bp-search" value={query} placeholder={COPY.searchPlaceholder}
          aria-label="Search for a tool" onChange={(e) => setQuery(e.target.value)} />
        <div className="bp-grid">
          {shown.map((t) => <ToolCard key={t.title} tool={t} />)}
        </div>
        {!shown.length && (
          <p className="bp-empty">No tool matches “{query}”. Try a shorter word, such as “merge” or “word”.</p>
        )}
      </section>

      <section className="bp-how" aria-labelledby="how-title">
        <h2 id="how-title">{COPY.howTitle}</h2>
        <p className="bp-how-sub">{COPY.howText}</p>
        <ol className="bp-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="bp-step">
              <span className="bp-step-no">Step {i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <p className="bp-step-hint">{s.hint}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bp-trust" aria-labelledby="trust-title">
        <h2 id="trust-title">{COPY.trustTitle}</h2>
        {TRUST_POINTS.length > 0 && (
          <ul className="bp-trust-list">
            {TRUST_POINTS.map((p) => (
              <li key={p.title}><h3>{p.title}</h3><p>{p.text}</p></li>
            ))}
          </ul>
        )}
      </section>

      {TRUSTED_LOGOS.length > 0 && (
        <section className="bp-trusted" aria-label={COPY.trustedBy}>
          <div className="bp-rule"><span>{COPY.trustedBy}</span></div>
          <ul className="bp-logos">
            {TRUSTED_LOGOS.map((l) => <li key={l.name}><img src={l.src} alt={l.name} loading="lazy" /></li>)}
          </ul>
        </section>
      )}
    </main>
  );
}