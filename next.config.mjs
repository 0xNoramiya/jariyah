import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Lets a production build run beside a dev server without sharing its folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    serverComponentsExternalPackages: ["postgres"],
    // Share cards read their typefaces from disk; make sure a serverless bundle carries them.
    outputFileTracingIncludes: {
      "/opengraph-image": ["./src/assets/**"],
      "/m/[slug]/opengraph-image": ["./src/assets/**"],
      "/m/[slug]/open/opengraph-image": ["./src/assets/**"],
    },
  },
};

export default withNextIntl(nextConfig);
