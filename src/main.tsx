import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { deriveTokens, resolveTheme } from "./domain/theme";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/dashboard.css";
import "./styles/surfaces.css";
import "./styles/import.css";
import "./styles/performance.css";
import "./styles/wheel.css";
import { applyTheme } from "./theme-style";

// The signature palette applies until the saved setting has loaded.
applyTheme(deriveTokens(resolveTheme({ mode: "adaptive" })));

const root = document.getElementById("root");
if (!root) throw new Error("Rhapsode could not find its app root.");
createRoot(root).render(<StrictMode><App /></StrictMode>);
