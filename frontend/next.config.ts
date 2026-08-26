import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    /**
     * next/image refuses any host not listed here, so an attacker cannot
     * point the optimiser at an arbitrary URL and use the server as a
     * proxy. Only Unsplash's image CDN is allowed.
     */
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
  /* config options here */
};

export default nextConfig;
