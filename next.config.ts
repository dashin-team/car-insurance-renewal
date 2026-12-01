import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the Postgres drivers external so Netlify's Node functions load them
  // from node_modules instead of a broken bundle.
  serverExternalPackages: ["@netlify/database", "@neondatabase/serverless", "pg"],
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
