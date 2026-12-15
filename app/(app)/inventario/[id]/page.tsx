import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { costoReceta, esPreparado, listarProductos, stockBajo } from "@/lib/catalogo/repo";
import { cantidad, soles } from "@/lib/format";
import { etiquetaUnidad, Inicial } from "@/components/inventario/comunes";
import { claseBotonAccion, Pagina } from "@/components/ui/Pagina";

export default async function ProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("inventario")) redirect("/venta");

  const { id } = await params;
  // La lista ya está en caché por petición (la usa el layout para las alertas): no hay una consulta extra.
  const p = (await listarProductos(tenant.id)).find((x) => x.id === id);
  if (!p) notFound();

  const todos = await listarProductos(tenant.id);
  const porId = new Map(todos.map((x) => [x.id, x]));
  const preparado = esPreparado(p);
  const insumo = p.tipo === "insumo";
  const costo = preparado ? costoReceta(p, porId) : p.precioCompra;
  const margen = p.precioVenta > 0 ? Math.round(((p.precioVenta - costo) / p.precioVenta) * 100) : 0;
  const u = etiquetaUnidad(p.unidad);
  const filas: [string, string][] = [
    ["Tipo", insumo ? "Insumo" : preparado ? "Preparado (con receta)" : "Producto"],
    ["Código", p.codigo || "—"],
    [insumo ? "Se mide en" : "Se vende por", p.unidad === "kg" ? "Peso (kg)" : "Unidad"],
    [preparado ? "Costo según insumos" : "Costo de compra", soles(costo)],
    ...(insumo ? [] : ([["Precio de venta", soles(p.precioVenta)], ["Margen", `${margen} %`]] as [string, string][])),
    ...(preparado
      ? []
      : ([
          ["Stock actual", `${cantidad(p.stock)} ${u}`],
          ["Stock mínimo", `${cantidad(p.stockMinimo)} ${u}`],
        ] as [string, string][])),
    ...(p.compraPresentacion ? ([["Se compra en", `${p.compraPresentacion} (rinde ${cantidad(p.compraRinde)} ${u})`]] as [string, string][]) : []),
    ["Proveedor", p.proveedor || "—"],
  ];

  return (
    <Pagina titulo="Detalle del producto" volver="/inventario">
      <div className="flex max-w-xl flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <Inicial nombre={p.nombre} categoria={p.categoria} />
          <div>
            <p className="text-xl font-semibold">{p.nombre}</p>
            <p className="text-sm text-neutral-500">Categoría: {p.categoria}</p>
            <p className={`text-sm font-medium ${p.activo ? "text-green-700" : "text-neutral-500"}`}>
              {p.activo ? "Activo" : "Inactivo"}
            </p>
          </div>
        </div>

        {stockBajo(p) && (
          <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">
            ▲ Stock bajo: {cantidad(p.stock)} {u} (mínimo {cantidad(p.stockMinimo)})
          </p>
        )}

        <dl className="divide-y divide-neutral-100">
          {filas.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
              <dt className="text-neutral-500">{k}</dt>
              <dd className="text-right font-medium tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        {preparado && (
          <section>
            <h2 className="mb-2 text-sm font-semibold">Receta (por unidad vendida)</h2>
            <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100 text-sm">
              {p.receta.map((l) => {
                const ins = porId.get(l.insumoId);
                return (
                  <li key={l.insumoId} className="flex justify-between gap-3 px-3 py-2">
                    <span>{ins?.nombre ?? "Insumo eliminado"}</span>
                    <span className="tabular-nums text-neutral-600">
                      {cantidad(l.cantidad)} {ins ? etiquetaUnidad(ins.unidad) : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <Link href={`/inventario/${p.id}/editar`} className={claseBotonAccion}>
          Editar producto
        </Link>
      </div>
    </Pagina>
  );
}
