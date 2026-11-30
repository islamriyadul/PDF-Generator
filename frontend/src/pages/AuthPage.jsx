import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import "../styles/auth.css";

const EMAIL = /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/;
const safeNext = (n) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") && !/^\/(login|signup)/.test(n) ? n : "/");

const icons = {
  mail: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12.5" rx="1.5" /><path d="M3.5 7l8.5 6.5L20.5 7" /></svg>,
  lock: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.2" /><path d="M8.2 10.5V8a3.8 3.8 0 017.6 0v2.5" /></svg>,
  user: <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 4.2a3.3 3.3 0 110 6.6 3.3 3.3 0 010-6.6zm0 13.1a7.7 7.7 0 01-5.8-2.6c.3-1.9 3-3 5.8-3s5.5 1.1 5.8 3a7.7 7.7 0 01-5.8 2.6z" /></svg>,
};

function GoogleG() {
  return (
    <svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// the Log in page and the Create new account page (same layout)
export default function AuthPage({ mode }) {
  const signup = mode === "signup";
  const { user, ready, login, register, googleLogin, googleId } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleReady, setGoogleReady] = useState(() => !!window.google?.accounts?.oauth2);

  useEffect(() => { document.title = signup ? "Create new account – BorrowPDF" : "Log in – BorrowPDF"; }, [signup]);
  useEffect(() => { if (ready && user) navigate(next, { replace: true }); }, [ready, user, next, navigate]);

  // load Google's sign-in script once, so the button works at the first click
  useEffect(() => {
    if (!googleId || window.google?.accounts?.oauth2) return;
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => setGoogleReady(true);
    document.head.appendChild(s);
  }, [googleId]);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setError(""); };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const email = form.email.trim();
    if (signup && !form.name.trim()) return setError("Please enter your name.");
    if (!EMAIL.test(email)) return setError("Please enter a valid email address.");
    if (signup && form.password.length < 8) return setError("Your password needs at least 8 characters.");
    if (!signup && !form.password) return setError("Please enter your password.");
    setBusy(true); setError("");
    try {
      if (signup) await register(form.name.trim(), email, form.password);
      else await login(email, form.password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const onGoogle = () => {
    setError("");
    if (!googleId) return setError("Google sign-in is not set up yet.");
    if (!googleReady) return setError("Google is still loading. Please try again in a moment.");
    window.google.accounts.oauth2.initTokenClient({
      client_id: googleId,
      scope: "openid email profile",
      callback: async (resp) => {
        if (resp.error || !resp.access_token) return setError("Google sign-in was cancelled.");
        setBusy(true);
        try { await googleLogin(resp.access_token); navigate(next, { replace: true }); }
        catch (err) { setError(err.message); setBusy(false); }
      },
      error_callback: (err) => setError(err.type === "popup_closed" ? "" : "Google sign-in could not start. Allow pop-ups for this site and try again."),
    }).requestAccessToken();
  };

  const q = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return (
    <main className={"au" + (signup ? " au--signup" : "")}>
      <Link to="/" className="au-brand">BorrowPDF</Link>
      <h1 className="au-title">{signup ? "Create new account" : "Log in to your account"}</h1>

      <form className="au-form" onSubmit={submit} noValidate>
        {signup && (
          <label className="au-field">{icons.user}
            <input type="text" name="name" placeholder="Name" aria-label="Name" autoComplete="name" maxLength={60} value={form.name} onChange={set("name")} />
          </label>
        )}
        <label className="au-field">{icons.mail}
          <input type="email" name="email" placeholder="Email" aria-label="Email" autoComplete="email" maxLength={254} value={form.email} onChange={set("email")} />
        </label>
        <label className="au-field">{icons.lock}
          <input type="password" name="password" placeholder={signup ? "New password" : "Password"} aria-label={signup ? "New password" : "Password"}
            autoComplete={signup ? "new-password" : "current-password"} maxLength={128} value={form.password} onChange={set("password")} />
        </label>
        {!signup && <Link className="au-forgot" to="/forgot-password">Forgot password?</Link>}
        <button type="submit" className="au-main" disabled={busy}>{busy ? "Please wait…" : signup ? "Sign up" : "Log in"}</button>
        <p className="au-error" role="alert">{error}</p>
      </form>

      <div className="au-or"><span>or</span></div>
      <button type="button" className="au-google" onClick={onGoogle} disabled={busy}><GoogleG />Continue with Google</button>

      <p className="au-switch">
        {signup ? "Already have an account?" : "Don’t have an account?"}{" "}
        <Link to={(signup ? "/login" : "/signup") + q}>{signup ? "Log in" : "Create an account"}</Link>
      </p>
    </main>
  );
}
