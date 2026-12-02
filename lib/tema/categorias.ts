/**
 * Un color estable por categoría (mismo nombre, mismo color) tomado de la paleta categórica validada.
 * Identifica visualmente la categoría; los datos (stock, precios) siguen en texto.
 */
const PALETA = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

export function colorCategoria(nombre: string): string {
  let h = 0;
  for (const c of nombre.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

/** Fondo suave y texto oscuro del mismo tono: legible sobre el fondo. */
export function estiloCategoria(nombre: string) {
  const c = colorCategoria(nombre);
  return {
    background: `color-mix(in oklab, ${c} 18%, white)`,
    color: `color-mix(in oklab, ${c} 55%, black)`,
  };
}
