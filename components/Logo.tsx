/* eslint-disable @next/next/no-img-element */

// Proporción real del PNG recortado (2911×932) → evita deformación
// cuando el logo es hijo de un flex con align-items:stretch.
const LOGO_RATIO = 2911 / 932;

export function Logo({ className = "", height = 38 }: { className?: string; height?: number }) {
  const width = Math.round(height * LOGO_RATIO);
  return (
    <img
      src="/brand/logo-cve.png"
      alt="Carlos V Education"
      width={width}
      height={height}
      style={{ height, width }}
      className={`shrink-0 ${className}`}
    />
  );
}

export function Lion({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src="/brand/lion.png"
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size }}
    />
  );
}
