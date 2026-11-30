import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import "../styles/auth.css";

const lockIcon = (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.2" /><path d="M8.2 10.5V8a3.8 3.8 0 017.6 0v2.5" /></svg>
);

// The page that opens from the link in the email
export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ next: "", again: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.title = "Choose a new password – BorrowPDF"; }, []);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setError(""); };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (form.next.length < 8) return setError("Your new password needs at least 8 characters.");
    if (form.next !== form.again) return setError("The two passwords are not the same.");
    setBusy(true); setError("");
    try { await resetPassword(token, form.next); setDone(true); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <main className="au">
      <Link to="/" className="au-brand">BorrowPDF</Link>
      <h1 className="au-title">Choose a new password</h1>
      {!token ? (
        <>
          <p className="au-note">This link is not complete. Please open the link from your email again, or ask for a new one.</p>
          <p className="au-switch"><Link to="/forgot-password">Send a new link</Link></p>
        </>
      ) : done ? (
        <>
          <p className="au-ok" role="status">Your password is saved. All devices were logged out.</p>
          <p className="au-switch"><Link to="/login">Log in</Link></p>
        </>
      ) : (
        <form className="au-form" onSubmit={submit} noValidate>
          <label className="au-field">{lockIcon}
            <input type="password" placeholder="New password (8 or more characters)" aria-label="New password" autoComplete="new-password" maxLength={128} value={form.next} onChange={set("next")} />
          </label>
          <label className="au-field">{lockIcon}
            <input type="password" placeholder="Repeat new password" aria-label="Repeat new password" autoComplete="new-password" maxLength={128} value={form.again} onChange={set("again")} />
          </label>
          <button type="submit" className="au-main" disabled={busy}>{busy ? "Please wait…" : "Save password"}</button>
          <p className="au-error" role="alert">{error}</p>
          {error.includes("link") && <p className="au-switch"><Link to="/forgot-password">Send a new link</Link></p>}
        </form>
      )}
    </main>
  );
}
