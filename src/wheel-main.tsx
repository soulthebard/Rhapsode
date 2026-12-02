/** The public song wheel's entry point. It imports nothing from the manager's session, storage, or queue code. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/surfaces.css";
import "./styles/wheel.css";
import { applyDefaultTheme } from "./theme-style";
import { StandaloneWheel } from "./wheel/standalone";

// The public wheel never reads the manager's saved theme. Until the page has read its own device preference it uses Laurel
// in the system appearance, and the page then applies that preference before the first paint.
applyDefaultTheme();

const root = document.getElementById("root");
if (!root) throw new Error("The song wheel could not find its page root.");
createRoot(root).render(<StrictMode><StandaloneWheel /></StrictMode>);
