import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import { hydrateOfflineStorage } from "./services/offlineStorage";
import { localStorageKeys } from "./services/storage";

async function startApp() {
  await hydrateOfflineStorage(localStorageKeys);
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    try {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    } catch (error) {
      console.error("Ramayaatri could not register its offline app shell.", error);
    }
  }
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void startApp();
