import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "../styles/home.css";
import { COPY, GROUP_ORDER, byGroup, byMenu } from "../data/tools";

function MenuLink({ tool, onNavigate }) {
  if (!tool.to) return <span className="bp-menu-item bp-menu-item--soon">{tool.title} <em>Soon</em></span>;
  return <Link className="bp-menu-item" to={`/${tool.to}`} onClick={onNavigate}>{tool.title}</Link>;
}

export default function Navbar() {
  const [open, setOpen] = useState(null);       // which dropdown is open
  const [mobile, setMobile] = useState(false);  // mobile menu panel
  const [notice, setNotice] = useState("");
  const root = useRef(null);
  const { pathname } = useLocation();

  const close = () => { setOpen(null); setMobile(false); };

  useEffect(close, [pathname]);

  useEffect(() => {
    const onDown = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(null); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const toggle = (name) => setOpen((cur) => (cur === name ? null : name));

  const dropdown = (name, label, content, wide) => (
    <div className="bp-dd">
      <button type="button" className="bp-nav-link bp-dd-btn" aria-expanded={open === name}
        aria-haspopup="true" onClick={() => toggle(name)}>
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      </button>
      {open === name && <div className={"bp-dd-panel" + (wide ? " bp-dd-panel--wide" : "")}>{content}</div>}
    </div>
  );

  return (
    <header className="bp-header" ref={root}>
      <nav className="bp-nav" aria-label="Main">
        <Link to="/" className="bp-logo" onClick={close}>{COPY.brand}</Link>

        <button type="button" className="bp-burger" aria-label="Menu" aria-expanded={mobile}
          onClick={() => setMobile((v) => !v)}>
          <span /><span /><span />
        </button>

        <div className={"bp-links" + (mobile ? " bp-links--open" : "")}>
          <Link className="bp-nav-link" to="/compress-pdf">Compress</Link>

          {dropdown("edit", "Edit",
            byMenu("edit").map((t) => <MenuLink key={t.title} tool={t} onNavigate={close} />))}

          {dropdown("convert", "Convert",
            byMenu("convert").map((t) => <MenuLink key={t.title} tool={t} onNavigate={close} />))}

          <Link className="bp-nav-link" to="/sign-pdf">e-Sign</Link>

          {dropdown("all", "All Tools",
            GROUP_ORDER.map((g) => (
              <div key={g} className="bp-dd-col">
                <div className="bp-dd-title">{g}</div>
                {byGroup(g).map((t) => <MenuLink key={t.title} tool={t} onNavigate={close} />)}
              </div>
            )), true)}

          <div className="bp-account">
            <button type="button" className="bp-login" onClick={() => setNotice("Accounts are coming soon.")}>Login</button>
            <button type="button" className="bp-signup" onClick={() => setNotice("Accounts are coming soon.")}>Sign up</button>
          </div>
        </div>
      </nav>
      {notice && <div className="bp-toast" role="status">{notice}</div>}
    </header>
  );
}
