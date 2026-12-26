import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: "687caa63762941c4e57bd991b4537cfd",
  },
};

export default nextConfig;
