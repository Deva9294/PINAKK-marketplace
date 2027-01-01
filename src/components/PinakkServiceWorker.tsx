"use client";

import { useEffect } from "react";

export default function PinakkServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(error => {
      console.warn("PINAKK service worker registration failed", error);
    });
  }, []);
  return null;
}
