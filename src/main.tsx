import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Register PWA service worker (production only, skip on Lovable preview/published hosts where /sw.js redirects)
if ("serviceWorker" in navigator && import.meta.env.PROD && !/\.lovable\.(app|dev)$/.test(location.hostname)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("SW registration failed:", e));
  });
}
