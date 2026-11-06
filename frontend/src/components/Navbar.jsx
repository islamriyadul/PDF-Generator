import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "../styles/home.css";
import "../styles/menu.css";
import { COPY } from "../data/tools";
import { ALL_MENU, CONVERT_MENU, EDIT_MENU } from "../data/menus";
import ToolIcon from "./ToolIcon";

function MenuItem({ item, onNavigate }) {
  const inner = (
    <>
      <ToolIcon title={item.icon} size={20} />
      <span className="bp-mi-label">{item.label}</span>
      {!item.to && <em>Soon</em>}
    </>
  );
  if (!item.to) return <span className="bp-menu-item bp-menu-item--soon" title="Coming soon">{inner}</span>;
  return <Link className="bp-menu-item" to={`/${item.to}`} onClick={onNavigate}>{inner}</Link>;
}

function MegaMenu({ groups, onNavigate }) {
  return (
    <div className="bp-mega-grid" style={{ "--cols": groups.length }}>
      {groups.map((g) => (
        <div key={g.title} className="bp-dd-col">
          <div className="bp-dd-title">{g.title}</div>
          {g.items.map((item) => <MenuItem key={item.label} item={item} onNavigate={onNavigate} />)}
        </div>
      ))}
    </div>
  );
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

  // Hover opening only on desktop mouse screens. Phones and tablets keep tap-to-open.
  const hoverMode = () => window.matchMedia("(hover: hover) and (min-width: 861px)").matches;
  const timer = useRef(null);
  const cancelClose = () => { clearTimeout(timer.current); };
  const hoverOpen = (name) => { if (hoverMode()) { cancelClose(); setOpen(name); } };
  const hoverClose = () => {
    if (!hoverMode()) return;
    cancelClose();
    timer.current = setTimeout(() => setOpen(null), 200);   // small delay so the mouse can cross the gap
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const toggle = (name) => {
    if (hoverMode()) { setOpen(name); return; }   // already opened by hover, so a click keeps it open
    setOpen((cur) => (cur === name ? null : name));
  };

  const dropdown = (name, label, groups, centered) => (
    <div className={"bp-dd" + (centered ? " bp-dd--center" : "")}
      onMouseEnter={() => hoverOpen(name)} onMouseLeave={hoverClose}>
      <button type="button" className="bp-nav-link bp-dd-btn" aria-expanded={open === name}
        aria-haspopup="true" onClick={() => toggle(name)}>
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      </button>
      {open === name && (
        <div className={"bp-mega bp-mega--" + name}>
          <MegaMenu groups={groups} onNavigate={close} />
        </div>
      )}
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
          {dropdown("edit", "Edit", EDIT_MENU)}
          {dropdown("convert", "Convert", CONVERT_MENU)}
          <Link className="bp-nav-link" to="/sign-pdf">e-Sign</Link>
          {dropdown("all", "All Tools", ALL_MENU, true)}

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
