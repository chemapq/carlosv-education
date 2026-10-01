import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imagen Docker mínima (servidor AWS): .next/standalone + static + public.
  output: "standalone",
  // Postgres: se cargan en tiempo de ejecución, no se empaquetan (PGlite trae ficheros wasm).
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
};

export default nextConfig;
