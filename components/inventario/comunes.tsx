import type { Producto } from "@/lib/catalogo/repo";
import { colorCategoria, estiloCategoria } from "@/lib/tema/categorias";

export const etiquetaUnidad = (u: Producto["unidad"]) => (u === "kg" ? "kg" : "unid.");

/** Cuadro con la inicial del producto, con el color de su categoría (las fotos llegan en una fase posterior). */
export function Inicial({ nombre, categoria }: { nombre: string; categoria?: string }) {
  return (
    <span
      className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg font-semibold text-brand"
      style={categoria ? estiloCategoria(categoria) : undefined}
    >
      {nombre.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Punto de color de la categoría, para chips y etiquetas. */
export function PuntoCategoria({ categoria }: { categoria: string }) {
  return <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorCategoria(categoria) }} />;
}
