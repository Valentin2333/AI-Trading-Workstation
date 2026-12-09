import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// NEXT_PUBLIC_DEMO=1 runs the in-browser demo backend (for hosting without the FastAPI service).
const demo = process.env.NEXT_PUBLIC_DEMO ?? "";

const config: NextConfig = {
  output: "export",
  env: { NEXT_PUBLIC_DEMO: demo },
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
