"import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "MintOS — Launch tokens. Trade transparently.",
  description: "A fair-launch token launchpad and marketplace, starting on Base.",
  applicationName: "MintOS",
  themeColor: "#090b10"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
