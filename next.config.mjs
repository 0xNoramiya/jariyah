import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Lets a production build run beside a dev server without sharing its folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Artwork changes rarely: let phones keep it for a month and refresh it quietly after a day.
  async headers() {
    return [
      {
        source: "/art/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }],
      },
    ];
  },
  experimental: {
    serverComponentsExternalPackages: ["postgres"],
    // Share cards read their typefaces from disk; make sure a serverless bundle carries them.
    outputFileTracingIncludes: {
      "/opengraph-image": ["./src/assets/**"],
      "/m/[slug]/opengraph-image": ["./src/assets/**"],
      "/m/[slug]/open/opengraph-image": ["./src/assets/**"],
      "/m/[slug]/night": ["./src/assets/**"],
    },
  },
};

export default withNextIntl(nextConfig);
