import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: false,
  ...(isDev
    ? {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: `${process.env.API_PROXY_TARGET ?? "http://localhost:8000"}/api/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default config;
