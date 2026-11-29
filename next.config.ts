import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Serve modern, compressed formats (AVIF first, WebP as fallback).
    formats: ["image/avif", "image/webp"],
    // Next 16 requires an explicit list of allowed quality values.
    qualities: [60, 75, 85],
    // Placeholder photos come from Unsplash. Once the client's photos are in
    // /public/images this entry can be removed.
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
