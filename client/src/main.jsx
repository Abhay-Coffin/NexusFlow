
import React from "react";
import { createRoot } from "react-dom/client";

import RootApp from "./RootApp";
import { AuthProvider } from "./context/AuthContext";

import "./styles.css";
import "./responsive.css";
import "./auth.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <RootApp />
    </AuthProvider>
  </React.StrictMode>
);
