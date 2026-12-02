import { useState } from "react";
import { authenticate, saveSession } from "./api.js";

export default function AuthDialog({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState("register");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const request = mode === "register"
        ? { email, password, displayName }
        : { email, password };
      const response = await authenticate(mode, request);
      onAuthenticated(saveSession(response));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="st-auth-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="st-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="st-auth-title">
        <button className="st-auth-close" type="button" onClick={onClose} aria-label="Close">×</button>
        <span className="st-section-kicker">YOUR STUDY SPACE</span>
        <h2 id="st-auth-title">{mode === "register" ? "Join StudyTalk" : "Welcome back"}</h2>
        <p>{mode === "register" ? "Create an account to receive your private student username." : "Sign in to your student account."}</p>
        <form className="st-auth-form" onSubmit={submit}>
          {mode === "register" && (
            <label>
              Display name
              <input autoComplete="name" maxLength="80" required value={displayName}
                onChange={(event) => setDisplayName(event.target.value)} />
            </label>
          )}
          <label>
            Private email
            <input type="email" autoComplete="email" maxLength="254" required value={email}
              onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            Password
            <input type="password" autoComplete={mode === "register" ? "new-password" : "current-password"}
              minLength={mode === "register" ? 12 : undefined} maxLength="72" required value={password}
              onChange={(event) => setPassword(event.target.value)} />
            {mode === "register" && <small>Use at least 12 characters. Your password is never shown to other students.</small>}
          </label>
          {error && <div className="st-auth-error" role="alert">{error}</div>}
          <button className="st-button st-button-primary" type="submit" disabled={busy}>
            {busy ? "Please wait..." : mode === "register" ? "Create account" : "Sign in"}
          </button>
        </form>
        <button className="st-auth-switch" type="button" onClick={() => {
          setMode(mode === "register" ? "login" : "register");
          setError("");
        }}>
          {mode === "register" ? "Already registered? Sign in" : "New to StudyTalk? Create an account"}
        </button>
      </section>
    </div>
  );
}
