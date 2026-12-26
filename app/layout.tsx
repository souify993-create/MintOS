import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { PwaRuntime } from "@/components/pwa-runtime";

export const metadata: Metadata = {
  title: "MintOS — Token Launchpad",
  description: "Create and explore fair-launch tokens on Base and Solana.",
  applicationName: "MintOS",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MintOS"
  },
  icons: {
    icon: "/mintos-icon.svg",
    apple: "/mintos-icon.svg"
  }
};

export const viewport: Viewport = {
  themeColor: "#080d18",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Providers>{children}<PwaRuntime /></Providers></body></html>;
}
