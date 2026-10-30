import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imagen Docker mínima (servidor AWS): .next/standalone + static + public.
  output: "standalone",
  // Postgres: se cargan en tiempo de ejecución, no se empaquetan (PGlite trae ficheros wasm).
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
  // Certificación con foto del rostro y del documento (heredada del prototipo original): desactivada
  // desde el 30/10 hasta que Carlos V la pida. El código sigue en app/acreditacion y app/evaluacion.
  async redirects() {
    return ["/acreditacion", "/evaluacion"].map((source) => ({ source, destination: "/test-adaptativo", permanent: false }));
  },
};

export default nextConfig;
