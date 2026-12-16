import type { NextConfig } from "next";

/** URL de la API NestJS. La web la llama siempre como /api/* (mismo origen) y Next la reenvía. */
const API_URL = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // Sin Cache Components: el panel es privado y se dibuja en el navegador con datos de la API,
  // así que prerenderizar no aporta y sus validaciones solo complican al equipo.
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
