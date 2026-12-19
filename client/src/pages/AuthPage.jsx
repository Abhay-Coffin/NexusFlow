
import React, { useState } from "react";
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  User,
  ShieldCheck,
  Cpu,
  Zap
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "../auth.css";

export default function AuthPage() {
  const { login, register } = useAuth();

  const [mode, setMode] = useState("login");
  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isLogin = mode === "login";

  const switchMode = () => {
    setMode(isLogin ? "register" : "login");
    setError("");
    setSuccess("");
    setPassword("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (!isLogin && name.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }

    if (!isLogin && password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setSubmitting(true);

      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }

      setSuccess(
        isLogin
          ? "Login successful."
          : "Account created successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-background-glow" />

      <section className="auth-layout">

        {/* LEFT BRANDING SECTION */}
        <div className="auth-brand-panel">

          <div className="auth-brand">
            <div className="auth-brand-icon">
              <Activity size={25} />
            </div>

            <div>
              <h2>NEXUSFLOW</h2>
              <span>INTELLIGENT IOT PLATFORM</span>
            </div>
          </div>

          <div className="auth-brand-content">
            <div className="auth-status">
              <span className="auth-status-dot" />
              SYSTEM MONITORING PLATFORM
            </div>

            <h1>
              Monitor.
              <br />
              Analyze.
              <br />
              <span>Control.</span>
            </h1>

            <p>
              A unified IoT telemetry and intelligent
              rule engine for real-time device monitoring,
              analytics and automated alerts.
            </p>

            <div className="auth-feature-list">
              <div>
                <Activity />
                <span>Real-time telemetry monitoring</span>
              </div>

              <div>
                <ShieldCheck />
                <span>Secure user authentication</span>
              </div>

              <div>
                <Zap />
                <span>Automated alert management</span>
              </div>

              <div>
                <Cpu />
                <span>Intelligent device management</span>
              </div>
            </div>
          </div>

          <div className="auth-brand-footer">
            NEXUSFLOW © 2026
            <span>VISUAL IOT TELEMETRY ENGINE</span>
          </div>
        </div>

        {/* RIGHT AUTHENTICATION SECTION */}
        <div className="auth-form-panel">

          <div className="auth-mobile-brand">
            <Activity size={24} />
            <strong>NEXUSFLOW</strong>
          </div>

          <div className="auth-form-container">

            <div className="auth-form-heading">
              <span className="auth-eyebrow">
                {isLogin ? "WELCOME BACK" : "GET STARTED"}
              </span>

              <h2>
                {isLogin
                  ? "Sign in to your account"
                  : "Create your account"}
              </h2>

              <p>
                {isLogin
                  ? "Enter your credentials to access your dashboard."
                  : "Create an account to start monitoring your IoT network."}
              </p>
            </div>

            <div className="auth-mode-switch">
              <button
                type="button"
                className={isLogin ? "active" : ""}
                onClick={() => {
                  if (!isLogin) switchMode();
                }}
              >
                Sign In
              </button>

              <button
                type="button"
                className={!isLogin ? "active" : ""}
                onClick={() => {
                  if (isLogin) switchMode();
                }}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              {!isLogin && (
                <div className="auth-field">
                  <label>Full Name</label>

                  <div className="auth-input-wrapper">
                    <User size={18} />

                    <input
                      type="text"
                      placeholder="Enter your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      minLength={2}
                      maxLength={60}
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="auth-field">
                <label>Email Address</label>

                <div className="auth-input-wrapper">
                  <Mail size={18} />

                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label>Password</label>

                <div className="auth-input-wrapper">
                  <LockKeyhole size={18} />

                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder={
                      isLogin
                        ? "Enter your password"
                        : "Create a strong password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={isLogin ? undefined : 8}
                    autoComplete={
                      isLogin
                        ? "current-password"
                        : "new-password"
                    }
                    required
                  />

                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showPassword
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}
                  </button>
                </div>

                {!isLogin && (
                  <span className="auth-field-hint">
                    Use at least 8 characters.
                  </span>
                )}
              </div>

              {error && (
                <div className="auth-message auth-error">
                  {error}
                </div>
              )}

              {success && (
                <div className="auth-message auth-success">
                  {success}
                </div>
              )}

              <button
                className="auth-submit"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? "Please wait..."
                  : isLogin
                    ? "Sign In"
                    : "Create Account"}

                {!submitting && <ArrowRight size={18} />}
              </button>

            </form>

            <div className="auth-bottom-text">
              {isLogin
                ? "Don't have an account?"
                : "Already have an account?"}

              <button type="button" onClick={switchMode}>
                {isLogin ? "Create account" : "Sign in"}
              </button>
            </div>

            <div className="auth-security-note">
              <ShieldCheck size={15} />
              Protected authentication powered by NexusFlow
            </div>

          </div>
        </div>
      </section>
    </main>
  );
}
