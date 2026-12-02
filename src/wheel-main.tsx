/** The public song wheel's entry point. It imports nothing from the manager's session, storage, or queue code. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { deriveTokens, resolveTheme } from "./domain/theme";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/surfaces.css";
import "./styles/wheel.css";
import { applyTheme } from "./theme-style";
import { StandaloneWheel } from "./wheel/standalone";

applyTheme(deriveTokens(resolveTheme({ mode: "adaptive" })));

const root = document.getElementById("root");
if (!root) throw new Error("The song wheel could not find its page root.");
createRoot(root).render(<StrictMode><StandaloneWheel /></StrictMode>);
