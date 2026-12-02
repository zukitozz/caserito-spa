import type { CSSProperties } from "react";

/**
 * Identidad visual de un negocio. Regla 60/30/10:
 * - 60 % neutros (fijos, no se personalizan)
 * - 30 % color de marca: cabeceras, navegación, enlaces activos, gráficos
 * - 10 % acento: solo las acciones clave ("Cobrar", "Guardar", "Nueva venta")
 * Los colores semánticos (stock bajo, error, éxito) tampoco se personalizan.
 */
export type Marca = { marca: string; acento: string };

export const MARCA_DEFECTO: Marca = { marca: "#0f766e", acento: "#0f766e" };

export const esColorHex = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);

function luminancia(hex: string): number {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(0) + 0.7152 * canal(1) + 0.0722 * canal(2);
}

const contraste = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Texto legible sobre un color: el que dé más contraste, blanco o casi negro. */
export function textoSobre(hex: string): string {
  const l = luminancia(hex);
  return contraste(l, 1) >= contraste(l, luminancia("#111111")) ? "#ffffff" : "#111111";
}

/** Variables CSS que consumen las utilidades bg-brand, text-brand, bg-accent, etc. */
export function estiloTema(m: Marca): CSSProperties {
  const marca = esColorHex(m.marca) ? m.marca : MARCA_DEFECTO.marca;
  const acento = esColorHex(m.acento) ? m.acento : MARCA_DEFECTO.acento;
  return {
    "--brand": marca,
    "--brand-fg": textoSobre(marca),
    "--brand-soft": `color-mix(in oklab, ${marca} 10%, white)`,
    // Fondo de página con un toque de marca, y tono profundo para el menú lateral
    "--wash": `color-mix(in oklab, ${marca} 5%, #fafafa)`,
    "--brand-deep": `color-mix(in oklab, ${marca} 50%, black)`,
    "--accent": acento,
    "--accent-fg": textoSobre(acento),
  } as CSSProperties;
}
