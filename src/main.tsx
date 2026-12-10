import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/source-sans-3";
import { App } from "./App";
import { applyAppearance, readAppearance, watchSystemAppearance } from "./state/appearance";
import { AuthProvider } from "./state/auth";
import "./styles.css";

applyAppearance(readAppearance());

function AppearanceWatch() {
  useEffect(() => watchSystemAppearance(), []);
  return null;
}

registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <AppearanceWatch />
      <App />
    </AuthProvider>
  </StrictMode>,
);
