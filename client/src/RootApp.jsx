
import React from "react";
import App from "./App";
import AuthPage from "./pages/AuthPage";
import { useAuth } from "./context/AuthContext";

export default function RootApp() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-spinner" />
        <p>Initializing NexusFlow...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="nexus-authenticated">
      <header className="nexus-account-bar">
        <div>
          <span className="nexus-account-status" />
          <span>Authenticated</span>
          <strong>{user.name}</strong>
        </div>

        <button
          type="button"
          onClick={logout}
          className="nexus-logout-button"
        >
          Sign Out
        </button>
      </header>

      <App />
    </div>
  );
}
