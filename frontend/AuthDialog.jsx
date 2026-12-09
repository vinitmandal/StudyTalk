import { useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, GraduationCap, LoaderCircle, LockKeyhole, Mail, X } from "lucide-react";
import { authenticate, saveSession } from "./api.js";

export default function AuthDialog({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState("register");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const firstFieldRef = useRef(null);

  useEffect(() => {
    firstFieldRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
      <section className="st-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="st-auth-title" ref={dialogRef}>
        <button className="st-auth-close" type="button" onClick={onClose} aria-label="Close authentication dialog"><X size={18} /></button>
        <div className="st-auth-brand"><span><GraduationCap size={22} /></span><b>StudyTalk</b></div>
        <span className="st-section-kicker">{mode === "register" ? "START YOUR STUDY SPACE" : "CONTINUE LEARNING"}</span>
        <h2 id="st-auth-title">{mode === "register" ? "Create your account" : "Welcome back"}</h2>
        <p>{mode === "register" ? "You’ll receive a private generated student username." : "Sign in to continue to your StudyTalk workspace."}</p>
        <form className="st-auth-form" onSubmit={submit}>
          {mode === "register" && (
            <label className="st-auth-field">
              <span>Display name</span>
              <div className="st-auth-input">
                <GraduationCap size={17} />
                <input ref={firstFieldRef} autoComplete="name" maxLength="80" required value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)} placeholder="How should friends see you?" />
              </div>
            </label>
          )}
          <label className="st-auth-field">
            <span>Private email</span>
            <div className="st-auth-input">
              <Mail size={17} />
              <input ref={mode === "login" ? firstFieldRef : undefined} type="email" autoComplete="email" maxLength="254" required value={email}
                onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            </div>
          </label>
          <label className="st-auth-field">
            <span>Password</span>
            <div className="st-auth-input">
              <LockKeyhole size={17} />
              <input type={showPassword ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"}
                minLength={mode === "register" ? 12 : undefined} maxLength="72" required value={password}
                onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "At least 12 characters" : "Enter your password"} />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {mode === "register" && <small className="st-auth-help">Your password is private and is never shown to other students.</small>}
          </label>
          {error && <div className="st-auth-error" role="alert">{error}</div>}
          <button className="st-button st-button-primary" type="submit" disabled={busy}>
            {busy ? <><LoaderCircle size={17} className="st-auth-spinner" /> Please wait</>
              : <>{mode === "register" ? "Create account" : "Sign in"} <ArrowRight size={17} /></>}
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
