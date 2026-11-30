import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import "../styles/auth.css";

// A logged-in person sets a password (people who joined with Google have none) or changes it
export default function SetPassword() {
  const { user, ready, setPassword } = useAuth();
  const [form, setForm] = useState({ current: "", next: "", again: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hadPassword, setHadPassword] = useState(false);

  useEffect(() => { document.title = "Password – BorrowPDF"; }, []);
  if (!ready) return null;
  if (!user) return <Navigate to="/login?next=%2Faccount%2Fpassword" replace />;

  const has = user.has_password || hadPassword;
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setError(""); setDone(false); };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (has && !form.current) return setError("Please enter your current password.");
    if (form.next.length < 8) return setError("Your new password needs at least 8 characters.");
    if (form.next !== form.again) return setError("The two new passwords are not the same.");
    setBusy(true); setError("");
    try {
      await setPassword(form.next, form.current);
      setHadPassword(true);
      setForm({ current: "", next: "", again: "" });
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <main className="au au--inner">
      <h1 className="au-title">{has ? "Change password" : "Set a password"}</h1>
      {!has && <p className="au-note">You joined with Google. Set a password to also log in with your email ({user.email}).</p>}
      <form className="au-form" onSubmit={submit} noValidate>
        {has && (
          <label className="au-field">
            <input type="password" placeholder="Current password" aria-label="Current password" autoComplete="current-password" maxLength={128} value={form.current} onChange={set("current")} />
          </label>
        )}
        <label className="au-field">
          <input type="password" placeholder="New password (8 or more characters)" aria-label="New password" autoComplete="new-password" maxLength={128} value={form.next} onChange={set("next")} />
        </label>
        <label className="au-field">
          <input type="password" placeholder="Repeat new password" aria-label="Repeat new password" autoComplete="new-password" maxLength={128} value={form.again} onChange={set("again")} />
        </label>
        <button type="submit" className="au-main" disabled={busy}>{busy ? "Please wait…" : "Save password"}</button>
        <p className="au-error" role="alert">{error}</p>
        {done && <p className="au-ok" role="status">Your password is saved. Other devices were logged out.</p>}
      </form>
      <p className="au-switch"><Link to="/">Back to home</Link></p>
    </main>
  );
}
