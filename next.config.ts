import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["firebase-admin", "googleapis"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
