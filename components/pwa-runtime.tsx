"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaRuntime() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error: unknown) => {
        console.error("MintOS offline support could not be registered:", error);
      });
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setShowInstall(true);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setShowInstall(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setShowInstall(false);
    setInstallEvent(null);
  }

  if (!showInstall || !installEvent) return null;

  return (
    <aside className="pwa-install-prompt" aria-label="Install MintOS">
      <span className="pwa-install-icon"><Download size={17} /></span>
      <span className="pwa-install-copy"><strong>Install MintOS</strong><small>Use the full app experience on your device.</small></span>
      <button type="button" onClick={() => void install()}>Install</button>
      <button className="pwa-install-dismiss" type="button" aria-label="Dismiss install prompt" onClick={() => setShowInstall(false)}><X size={16}/></button>
    </aside>
  );
}
