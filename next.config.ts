import type { NextConfig } from "next";

/**
 * Hosting: GitHub Pages (static files only, no server).
 * `npm run build` writes the finished site to the /out folder, and the
 * workflow in .github/workflows/deploy.yml publishes it on every push to main.
 *
 * NEXT_PUBLIC_BASE_PATH is set by that workflow ("/elicris-apartment" on
 * github.io, empty once a custom domain is connected). Leave it unset locally.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  // (cacheComponents / partialPrefetching are server features: not available in a static export.)
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Static hosting can't resize images, so a small custom loader asks
    // Unsplash (the placeholder photos) to do it instead.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    qualities: [60, 75, 85],
  },
};

export default nextConfig;
