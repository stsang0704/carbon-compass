import { useState, type FormEvent } from "react";
import { Leaf } from "lucide-react";
import { BrandLockup } from "../components/Illustrations";
import { PhoneShell } from "../components/PhoneShell";
import { supabase } from "../lib/supabase";
import { checkUsernameAvailable } from "../state/communityProfiles";
import { normalizeUsername, usernameError } from "../model/username";
import { signInWithIdentifier } from "../state/signIn";
import { useAuth } from "../state/auth";

type View = "login" | "signup" | "forgot" | "check-email";

export function AuthGate({ initialView = "login", onBack }: { initialView?: "login" | "signup"; onBack: () => void }) {
  const { configured } = useAuth();
  const [view, setView] = useState<View>(initialView);
  const [notice, setNotice] = useState("");
  const atWelcome = view === "login" || view === "signup";

  return (
    <PhoneShell
      onBack={atWelcome ? () => { setNotice(""); onBack(); } : () => { setNotice(""); setView("login"); }}
      backLabel={atWelcome ? "Back" : "Back to log in"}
      hero={
        <>
          <BrandLockup />
          <h2>{heading(view)}</h2>
          <p className="lede">{lede(view)}</p>
        </>
      }
    >
      {configured ? null : (
        <p className="auth-note">
          Add your Supabase URL and anon key to a file named .env.local, then restart the app. Use the public anon key. Do not put the service-role key in the app.
        </p>
      )}
      {view === "login" ? (
        <LoginForm
          disabled={!configured}
          notice={notice}
          onSignup={() => { setNotice(""); setView("signup"); }}
          onForgot={() => { setNotice(""); setView("forgot"); }}
        />
      ) : null}
      {view === "signup" ? (
        <SignupForm
          disabled={!configured}
          onSent={() => setView("check-email")}
          onLogin={() => setView("login")}
        />
      ) : null}
      {view === "forgot" ? (
        <ForgotForm
          disabled={!configured}
          onSent={(address) => {
            setNotice(`If an account exists for ${address}, a reset link is on its way.`);
            setView("login");
          }}
        />
      ) : null}
      {view === "check-email" ? (
        <div className="stack">
          <p className="auth-note">Open the confirmation link in your email, then come back and log in. The link expires if it sits too long.</p>
          <button className="btn-primary" type="button" onClick={() => setView("login")}>
            Back to log in
          </button>
        </div>
      ) : null}
    </PhoneShell>
  );
}

export function ResetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    onDone();
  }

  return (
    <PhoneShell
      hero={
        <>
          <BrandLockup />
          <h2>Choose a new password.</h2>
          <p className="lede">Use at least 6 characters. You’ll stay signed in on this device.</p>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit}>
        <label>
          New password
          <input
            className="auth-field"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? <p className="auth-error">{error}</p> : null}
        <button className="btn-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </button>
      </form>
    </PhoneShell>
  );
}

function LoginForm({
  disabled,
  notice,
  onSignup,
  onForgot,
}: {
  disabled: boolean;
  notice: string;
  onSignup: () => void;
  onForgot: () => void;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const signInError = await signInWithIdentifier(identifier, password);
    setBusy(false);
    if (signInError) setError(signInError);
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <label>
        Username or email
        <input
          className="auth-field"
          type="text"
          autoComplete="username"
          required
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
        />
      </label>
      <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
      {notice ? <p className="auth-note">{notice}</p> : null}
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="btn-primary" type="submit" disabled={disabled || busy}>
        {busy ? "Logging in…" : "Log in"}
      </button>
      <button className="btn-secondary" type="button" onClick={onSignup}>
        Create account
      </button>
      <button className="text-button auth-text-button" type="button" onClick={onForgot}>
        Forgot password
      </button>
    </form>
  );
}

function SignupForm({
  disabled,
  onSent,
  onLogin,
}: {
  disabled: boolean;
  onSent: () => void;
  onLogin: () => void;
}) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    const format = usernameError(username);
    if (format || !normalizeUsername(username)) {
      setError(format || "Choose a username.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Those passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    const available = await checkUsernameAvailable(username);
    if (available) {
      setBusy(false);
      setError(available);
      return;
    }
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { username: normalizeUsername(username) },
        emailRedirectTo: window.location.origin,
      },
    });
    setBusy(false);
    if (signUpError) {
      setError(/username|unique|duplicate/i.test(signUpError.message) ? "That username is unavailable." : signUpError.message);
      return;
    }
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setError("An account with this email already exists. Log in instead.");
      return;
    }
    if (!data.session) onSent();
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <label>
        Username
        <input
          className="auth-field"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={3}
          maxLength={20}
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </label>
      <EmailField value={email} onChange={setEmail} />
      <PasswordField value={password} onChange={setPassword} autoComplete="new-password" />
      <label>
        Confirm password
        <input
          className="auth-field"
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
      </label>
      <p className="quiet">
        Creating an account includes you in collective impact. Carbon Compass combines estimated savings and shows only the total, once at least five people take part. Your name, answers, and footprint stay private. You can opt out in Settings.
      </p>
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="btn-primary" type="submit" disabled={disabled || busy}>
        {busy ? "Creating account…" : "Create account"}
      </button>
      <button className="text-button auth-text-button" type="button" onClick={onLogin}>
        I already have an account
      </button>
    </form>
  );
}

function ForgotForm({ disabled, onSent }: { disabled: boolean; onSent: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    const address = email.trim();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: window.location.origin,
    });
    setBusy(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    onSent(address);
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <EmailField value={email} onChange={setEmail} />
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="btn-primary" type="submit" disabled={disabled || busy}>
        {busy ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      Email
      <input
        className="auth-field"
        type="email"
        autoComplete="email"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function PasswordField({
  value,
  onChange,
  autoComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  return (
    <label>
      Password
      <input
        className="auth-field"
        type="password"
        autoComplete={autoComplete}
        minLength={6}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function heading(view: View) {
  if (view === "signup") return "Create your account.";
  if (view === "forgot") return "Reset your password.";
  if (view === "check-email") return "Check your email.";
  return "Welcome back.";
}

function lede(view: View) {
  if (view === "signup") return "Choose a username, your email, and a password.";
  if (view === "forgot") return "We’ll email you a link to choose a new password.";
  if (view === "check-email") return "Confirm your address before you sign in.";
  return "Log in to open your footprint. Small changes, measurable impact.";
}

export function AuthStatus({ label }: { label: string }) {
  return (
    <div className="phone">
      <div className="stage">
        <span className="glyph welcome-glyph" aria-hidden="true">
          <Leaf size={22} strokeWidth={1.75} absoluteStrokeWidth />
        </span>
        <p className="quiet">{label}</p>
      </div>
    </div>
  );
}
