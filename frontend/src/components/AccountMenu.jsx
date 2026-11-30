import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import "../styles/auth.css";

// Header: Login and Sign up, or the person's name with a Log out menu
export default function AccountMenu() {
  const { user, ready, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const { pathname, search } = useLocation();

  useEffect(() => {
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, []);

  if (!ready) return <div className="bp-account" aria-hidden="true" />;
  if (!user) {
    const q = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return (
      <div className="bp-account">
        <Link className="bp-login" to={`/login${q}`}>Login</Link>
        <Link className="bp-signup" to={`/signup${q}`}>Sign up</Link>
      </div>
    );
  }
  return (
    <div className="bp-account" ref={box}>
      <button type="button" className="bp-user" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="bp-avatar" aria-hidden="true">{user.name.trim()[0]?.toUpperCase()}</span>
        <span className="bp-uname">{user.name}</span>
      </button>
      {open && (
        <div className="bp-umenu" role="menu">
          <div className="bp-umail">{user.email}</div>
          <Link role="menuitem" to="/account/password" onClick={() => setOpen(false)}>{user.has_password ? "Change password" : "Set password"}</Link>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); logout(); }}>Log out</button>
        </div>
      )}
    </div>
  );
}
