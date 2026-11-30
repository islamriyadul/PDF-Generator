import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import "../styles/auth.css";

const EMAIL = /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/;
const mailIcon = (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12.5" rx="1.5" /><path d="M3.5 7l8.5 6.5L20.5 7" /></svg>
);

// "Forgot password?": the person types their email and we send a reset link
export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.title = "Forgot password – BorrowPDF"; }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const value = email.trim();
    if (!EMAIL.test(value)) return setError("Please enter a valid email address.");
    setBusy(true); setError("");
    try { await forgotPassword(value); setSentTo(value); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <main className="au">
      <Link to="/" className="au-brand">BorrowPDF</Link>
      <h1 className="au-title">Forgot your password?</h1>
      {sentTo ? (
        <>
          <p className="au-note">If an account exists for <strong>{sentTo}</strong>, we sent an email with a link to choose a new password. The link works for 30 minutes. Please also look in your spam folder.</p>
          <p className="au-switch"><Link to="/login">Back to log in</Link></p>
        </>
      ) : (
        <>
          <p className="au-note">Type your email and we will send you a link to choose a new password. This also works if you joined with Google.</p>
          <form className="au-form" onSubmit={submit} noValidate>
            <label className="au-field">{mailIcon}
              <input type="email" placeholder="Email" aria-label="Email" autoComplete="email" maxLength={254} value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} />
            </label>
            <button type="submit" className="au-main" disabled={busy}>{busy ? "Please wait…" : "Send reset link"}</button>
            <p className="au-error" role="alert">{error}</p>
          </form>
          <p className="au-switch"><Link to="/login">Back to log in</Link></p>
        </>
      )}
    </main>
  );
}
