import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Postgres: se cargan en tiempo de ejecución, no se empaquetan (PGlite trae ficheros wasm).
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
  // Certificación con foto del rostro y del documento (heredada del prototipo original): desactivada
  // desde el 30/10 hasta que Carlos V la pida. El código sigue en app/acreditacion y app/evaluacion.
  async redirects() {
    const certificacion = ["/acreditacion", "/evaluacion"].map((source) => ({ source, destination: "/test-adaptativo", permanent: false }));
    // Pantallas del gestor de grupos: ocultas hasta que se desarrolle (23/12/2026, sale solo el evaluador).
    // El código sigue en app/grupos, app/admin/grupos y app/programa. NEXT_PUBLIC_GESTOR_GRUPOS=1 al compilar las enseña.
    // No afecta al enlace de grupo del test (/test-adaptativo?grupo=…), que es del evaluador y va con GRUPOS_ACTIVO=1.
    if (process.env.NEXT_PUBLIC_GESTOR_GRUPOS === "1") return certificacion;
    return [
      ...certificacion,
      { source: "/admin/grupos/:path*", destination: "/admin", permanent: false },
      ...["/grupos/:path*", "/programa/:path*"].map((source) => ({ source, destination: "/", permanent: false })),
    ];
  },
};

export default nextConfig;
