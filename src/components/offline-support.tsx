"use client";

import { useEffect } from "react";

/** Registers the service worker that keeps a claimed part readable offline. */
export default function OfflineSupport() {
  useEffect(() => {
    // Development bundles change on every edit and must never be cached.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  return null;
}
