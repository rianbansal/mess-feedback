import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off: every page here is per-user (cookies / login),
  // so there's little to cache, and leaving it off keeps the code simpler.

  // Dev only: let phones on the same Wi-Fi open http://<this-mac's-ip>:3000
  // (private network addresses). Has no effect on the deployed site.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*"],

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
