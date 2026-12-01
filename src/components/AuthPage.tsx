import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import Brand from "./Brand";
import { createLocalAccount, signInLocalAccount, type DemoSession } from "../services/auth";

interface AuthPageProps {
  onBack: () => void;
  onContinueAsGuest: () => void;
  onAuthenticated: (session: DemoSession) => void;
}

export default function AuthPage({ onBack, onContinueAsGuest, onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const session = mode === "signup"
        ? await createLocalAccount(email, password)
        : await signInLocalAccount(email, password);
      onAuthenticated(session);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The local demo account could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <header className="auth-header">
        <button className="auth-back" onClick={onBack}><ArrowLeft size={17} /> Back</button>
        <button className="brand-link" onClick={onBack} aria-label="Ramayaatri home"><Brand /></button>
        <button className="auth-guest-link" onClick={onContinueAsGuest}>Continue as guest <ArrowRight size={15} /></button>
      </header>
      <div className="auth-layout">
        <section className="auth-story">
          <div className="auth-story-art"><div className="auth-story-sun" /><div className="auth-story-palace"><i /><i /><i /><i /><span /></div><div className="auth-route"><span>JAIPUR</span><b>✳</b><span>YOUR WAY</span></div></div>
          <div className="eyebrow">YOUR INDIA, A LITTLE CLOSER</div>
          <h1>A familiar voice,<br /><em>wherever you go.</em></h1>
          <p>Save your trip details on this device and pick up your travel conversations when you return.</p>
          <div className="auth-story-note"><ShieldCheck size={16} /><span>Private to this browser<small>Local demo account · no external sign-in</small></span></div>
        </section>
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-card-mark"><LockKeyhole size={17} /></div>
          <div className="eyebrow">{mode === "signup" ? "A LITTLE SPACE FOR YOUR JOURNEY" : "WELCOME BACK, TRAVELLER"}</div>
          <h2 id="auth-title">{mode === "signup" ? "Create your account" : "Sign in"}</h2>
          <p className="auth-intro">{mode === "signup" ? "Set up a local demo account to keep your trip close." : "Sign in to your demo account on this device."}</p>
          <div className="auth-mode-tabs"><button className={mode === "signup" ? "selected" : ""} onClick={() => { setMode("signup"); setError(""); }}>Sign up</button><button className={mode === "signin" ? "selected" : ""} onClick={() => { setMode("signin"); setError(""); }}>Sign in</button></div>
          <form onSubmit={(event) => void submit(event)} className="auth-form">
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
            <label>Password<div className="password-field"><input type={visible ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "signup" ? "At least 8 characters" : "Your demo password"} minLength={8} required /><button type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button type="submit" className="button button-orange auth-submit" disabled={busy}>{busy ? "One moment…" : mode === "signup" ? "Create local account" : "Sign in"} <ArrowRight size={16} /></button>
          </form>
          <div className="auth-divider"><span /> OR <span /></div>
          <button className="auth-guest-button" onClick={onContinueAsGuest}><Sparkles size={15} /> Try the Jaipur demo without an account</button>
          <p className="auth-disclosure">Prototype only: accounts are stored in this browser and are not secure production authentication. Don’t use a real password or sensitive information.</p>
        </section>
      </div>
      <footer className="auth-footer"><span>Ramayaatri</span><span>Your Helpful Companion, Anywhere.</span><span>Made for curious journeys across India</span></footer>
    </main>
  );
}
