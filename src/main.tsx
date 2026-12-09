import "@fontsource-variable/inter/opsz.css";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Integrasi aplikasi Android (Capacitor); tidak melakukan apa pun di browser biasa
import("./lib/native").then((m) => m.initNative());
import("./lib/liquidGlassAuto").then((m) => m.initLiquidGlass());
