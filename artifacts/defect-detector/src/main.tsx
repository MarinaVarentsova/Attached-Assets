import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setBaseUrl } from "@workspace/api-client-react";

// VITE_API_URL: set this in Vercel (or any host) when the API server is
// deployed separately. When absent, all /api/* calls go to the same origin
// (works on Replit where the reverse proxy routes /api → Express).
const apiUrl = import.meta.env.VITE_API_URL ?? null;
console.log("[init] VITE_API_URL =", apiUrl ?? "(not set — using same-origin /api)");
setBaseUrl(apiUrl);

createRoot(document.getElementById("root")!).render(<App />);
