import { useId, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { PhoneShell } from "../components/PhoneShell";
import { supabase } from "../lib/supabase";

const minimumPassword = 6;

export function ChangePassword({ email, onBack }: { email: string; onBack: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!supabase) return;
    if (nextPassword.length < minimumPassword) {
      setNotice("");
      setError("Use at least 6 characters.");
      return;
    }
    if (nextPassword !== confirmPassword) {
      setNotice("");
      setError("Those passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session || !email) {
      setBusy(false);
      setError("Sign in again before changing your password.");
      return;
    }
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) {
      setBusy(false);
      setError(sessionMessage(verifyError.message) ?? "That current password doesn't match.");
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({
      password: nextPassword,
      current_password: currentPassword,
    });
    setBusy(false);
    if (updateError) {
      setError(updateMessage(updateError.message));
      return;
    }
    setCurrentPassword("");
    setNextPassword("");
    setConfirmPassword("");
    setNotice("Your password has been updated successfully.");
  }

  return (
    <PhoneShell
      className="account-screen"
      onBack={onBack}
      backLabel="Settings"
      hero={
        <>
          <p className="kicker">Profile</p>
          <h2>Change password</h2>
          <p className="lede">Use at least 6 characters. If you don’t remember the current one, use Forgot password on the sign-in screen.</p>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit}>
        <SecretField label="Current password" autoComplete="current-password" value={currentPassword} onChange={setCurrentPassword} />
        <SecretField label="New password" autoComplete="new-password" value={nextPassword} onChange={setNextPassword} />
        <p className="quiet">Use at least 6 characters.</p>
        <SecretField label="Confirm new password" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} />
        {notice ? <p className="auth-note">{notice}</p> : null}
        {error ? <p className="auth-error">{error}</p> : null}
        <button className="btn-primary" type="submit" disabled={busy}>
          {busy ? "Updating…" : "Update password"}
        </button>
      </form>
    </PhoneShell>
  );
}

function SecretField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <label htmlFor={id}>
      {label}
      <span className="password-field">
        <input
          id={id}
          className="auth-field"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minimumPassword}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={18} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" /> : <Eye size={18} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />}
        </button>
      </span>
    </label>
  );
}

function sessionMessage(message: string): string | null {
  if (/session|expired|jwt|not authenticated/i.test(message)) return "Sign in again before changing your password.";
  return null;
}

function updateMessage(message: string): string {
  if (/session|expired|reauth|nonce|not authenticated/i.test(message)) return "Sign in again before changing your password.";
  if (/same password|should be different|different from/i.test(message)) return "Choose a new password that is different from the current one.";
  if (/password/i.test(message) && /weak|at least|characters/i.test(message)) return "Use at least 6 characters.";
  return "The password could not be updated. Try again.";
}
