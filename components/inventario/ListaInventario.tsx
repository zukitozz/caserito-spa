"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { esPreparado, stockBajo, type Producto } from "@/lib/catalogo/repo";
import { cantidad, soles } from "@/lib/format";
import { IconoBuscar } from "@/components/ui/Iconos";
import { etiquetaUnidad, Inicial, PuntoCategoria } from "./comunes";

export function ListaInventario({ productos }: { productos: Producto[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("Todos");
  const hayInsumos = productos.some((p) => p.tipo === "insumo");
  const [vista, setVista] = useState<"producto" | "insumo">("producto");
  const delTipo = useMemo(() => productos.filter((p) => p.tipo === vista), [productos, vista]);

  const categorias = useMemo(
    () => ["Todos", ...[...new Set(delTipo.filter((p) => p.activo).map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, "es"))],
    [delTipo],
  );
  const hayInactivos = delTipo.some((p) => !p.activo);

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    return delTipo.filter((p) => {
      if (cat === "Inactivos") return !p.activo;
      if (!p.activo) return false;
      if (cat !== "Todos" && p.categoria !== cat) return false;
      return !t || p.nombre.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t);
    });
  }, [delTipo, q, cat]);

  const chip = (on: boolean) =>
    `shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${on ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-700"}`;

  return (
    <div className="flex flex-col gap-4">
      {hayInsumos && (
        <div className="flex gap-2" role="group" aria-label="Tipo de ítem">
          {(
            [
              ["producto", "Productos"],
              ["insumo", "Insumos"],
            ] as const
          ).map(([v, nombre]) => (
            <button
              key={v}
              type="button"
              aria-pressed={vista === v}
              onClick={() => {
                setVista(v);
                setCat("Todos");
              }}
              className={chip(vista === v)}
            >
              {nombre}
            </button>
          ))}
        </div>
      )}

      <label className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-neutral-500">
        <IconoBuscar width={18} height={18} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar productos…"
          aria-label="Buscar productos"
          className="w-full bg-transparent text-neutral-900 outline-none placeholder:text-neutral-400"
        />
      </label>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {[...categorias, ...(hayInactivos ? ["Inactivos"] : [])].map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`${chip(c === cat)} inline-flex items-center gap-2`}>
            {c !== "Todos" && c !== "Inactivos" && <PuntoCategoria categoria={c} />}
            {c}
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          {productos.length === 0 ? "Aún no tienes productos. Crea el primero." : "No hay productos que coincidan."}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visibles.map((p) => {
            const bajo = stockBajo(p);
            const preparado = esPreparado(p);
            return (
              <li key={p.id}>
                <Link
                  href={`/inventario/${p.id}`}
                  className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 hover:border-neutral-300"
                >
                  <Inicial nombre={p.nombre} categoria={p.categoria} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.nombre}</p>
                    <p className="text-sm text-neutral-500">
                      {preparado
                        ? `Preparado · ${p.receta.length} insumo${p.receta.length === 1 ? "" : "s"}`
                        : `Stock: ${cantidad(p.stock)} ${etiquetaUnidad(p.unidad)} · Mín.: ${cantidad(p.stockMinimo)}`}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {p.tipo === "insumo" ? (
                      <span className="rounded-lg bg-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-700">Insumo</span>
                    ) : (
                      <span className="rounded-lg bg-neutral-900 px-2.5 py-1 text-sm font-semibold tabular-nums text-white">
                        {soles(p.precioVenta)}
                      </span>
                    )}
                    {bajo && <span className="text-xs font-medium text-red-700">▲ Stock bajo</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
