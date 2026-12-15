import type { ReactNode, SVGProps } from "react";

function Icono({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...p}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

export const IconoInicio = (p: P) => (
  <Icono {...p}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V21h14V9.5" />
    <path d="M10 21v-6h4v6" />
  </Icono>
);
export const IconoVenta = (p: P) => (
  <Icono {...p}>
    <path d="M3 4h2.5l2.2 11h10.6L20.5 8H6.3" />
    <circle cx="9.5" cy="19.5" r="1.3" />
    <circle cx="17" cy="19.5" r="1.3" />
  </Icono>
);
export const IconoInventario = (p: P) => (
  <Icono {...p}>
    <path d="M12 3 3 7.5v9L12 21l9-4.5v-9L12 3Z" />
    <path d="M3 7.5 12 12l9-4.5M12 12v9" />
  </Icono>
);
export const IconoAlertas = (p: P) => (
  <Icono {...p}>
    <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </Icono>
);
export const IconoReportes = (p: P) => (
  <Icono {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
  </Icono>
);
export const IconoMas = (p: P) => (
  <Icono {...p}>
    <circle cx="5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="19" cy="12" r="1.2" fill="currentColor" />
  </Icono>
);
export const IconoSalir = (p: P) => (
  <Icono {...p}>
    <path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />
  </Icono>
);
export const IconoBuscar = (p: P) => (
  <Icono {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </Icono>
);
export const IconoSumar = (p: P) => (
  <Icono {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icono>
);
export const IconoRestar = (p: P) => (
  <Icono {...p}>
    <path d="M5 12h14" />
  </Icono>
);
export const IconoAtras = (p: P) => (
  <Icono {...p}>
    <path d="m15 5-7 7 7 7" />
  </Icono>
);
export const IconoCerrar = (p: P) => (
  <Icono {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icono>
);
export const IconoMoneda = (p: P) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.8-2.5 1.9 0 2.7 5 1.3 5 4 0 1.1-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.7-1.3M12 6.5V8m0 8v1.5" />
  </Icono>
);
export const IconoRecibo = (p: P) => (
  <Icono {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
    <path d="M9 8h6M9 12h6" />
  </Icono>
);
export const IconoTendencia = (p: P) => (
  <Icono {...p}>
    <path d="m3 17 6-6 4 4 8-8" />
    <path d="M15 7h6v6" />
  </Icono>
);
export const IconoMenu = (p: P) => (
  <Icono {...p}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </Icono>
);

export const IconoCompras = (p: P) => (
  <Icono {...p}>
    <path d="M5 8h14l-1 12H6L5 8Z" />
    <path d="M9 8a3 3 0 0 1 6 0" />
  </Icono>
);

export const IconoTurnos = (p: P) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icono>
);
