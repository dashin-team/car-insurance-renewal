import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every screen is private to the signed-in agent. Cache Components would
  // require a Suspense boundary around each of those reads without a public
  // shell worth prerendering, so routes stay dynamically rendered.
  cacheComponents: false,
  partialPrefetching: false,
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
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
