import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // cacheComponents fica desligado: ele proíbe `export const runtime = "nodejs"`,
  // que o projeto exige nas rotas que usam unpdf.
  poweredByHeader: false,
  // Servidor autocontido em .next/standalone (usado pelo .exe do Electron).
  output: "standalone",
  // Carregados do node_modules em runtime: binário nativo do libSQL e ESM do unpdf.
  serverExternalPackages: ["@libsql/client", "unpdf"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
