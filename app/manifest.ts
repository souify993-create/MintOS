import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MintOS — Token Launchpad",
    short_name: "MintOS",
    description: "Create and explore fair-launch tokens on Base and Solana.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#080d18",
    theme_color: "#080d18",
    categories: ["finance", "business"],
    icons: [
      { src: "/mintos-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/mintos-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }
    ]
  };
}
