import Link from "next/link";
import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { esPreparado, listarProductos } from "@/lib/catalogo/repo";
import { listarTurnos } from "@/lib/turnos/repo";
import { TablaTurnos } from "@/components/turnos/TablaTurnos";
import { etiquetaDia, ultimosDias } from "@/lib/fechas";
import { cantidad as fmtCantidad, r2, soles } from "@/lib/format";
import { resumenPorDia, sumarMapas } from "@/lib/ventas/repo";
import { ETIQUETA_METODO, type MetodoPago } from "@/lib/ventas/tipos";
import { BarrasRanking } from "@/components/charts/BarrasRanking";
import { GraficoArea } from "@/components/charts/GraficoArea";
import { IconoCompras, IconoMoneda, IconoRecibo, IconoTendencia } from "@/components/ui/Iconos";
import { Pagina } from "@/components/ui/Pagina";
import { Seccion, Tarjeta } from "@/components/ui/Tarjeta";

const DOCUMENTO: Record<string, string> = { nota_despacho: "Nota de despacho", boleta: "Boleta", factura: "Factura" };
const orden = (m: Record<string, number>, nombre: (k: string) => string, n = 8) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, valor]) => ({ nombre: nombre(k), valor }));

export default async function ReportesPage({ searchParams }: { searchParams: Promise<{ r?: string; t?: string }> }) {
  const tenant = await tenantRequerido();
  const m = tenant.perfil.modulos;
  if (!m.includes("reportes")) redirect("/venta");

  const sp = await searchParams;
  const rango = sp.r === "30" ? 30 : 7;
  const conCatalogo = m.includes("inventario");
  const pestanas: string[] = [
    "ventas",
    ...(conCatalogo ? ["productos", "ganancias"] : []),
    ...(conCatalogo && m.includes("compras") ? ["insumos"] : []),
    ...(m.includes("turnos") ? ["turnos"] : []),
  ];
  const tab = pestanas.includes(sp.t ?? "") ? (sp.t as string) : "ventas";

  const dias = ultimosDias(rango);
  const resumen = await resumenPorDia(tenant.id, dias[0], dias[dias.length - 1]);
  const porFecha = new Map(resumen.map((d) => [d.fecha, d]));
  const total = r2(resumen.reduce((a, d) => a + d.total, 0));
  const n = resumen.reduce((a, d) => a + d.n, 0);
  const ganancia = r2(resumen.reduce((a, d) => a + d.ganancia, 0));
  const compras = r2(resumen.reduce((a, d) => a + d.compras, 0));
  const serie = (campo: "total" | "ganancia") =>
    dias.map((f) => ({
      etiqueta: etiquetaDia(f, rango > 7),
      titulo: etiquetaDia(f),
      valor: porFecha.get(f)?.[campo] ?? 0,
    }));

  const href = (t: string, r: number) => `/reportes?t=${t}&r=${r}`;
  const chip = (activo: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium ${activo ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-700"}`;

  let contenido: React.ReactNode;
  if (tab === "ventas") {
    const metodos = sumarMapas(resumen, "porMetodo");
    contenido = (
      <>
        <Seccion titulo={`Ventas de los últimos ${rango} días`}>
          <GraficoArea nombre="Ventas" datos={serie("total")} />
        </Seccion>
        <div className="grid gap-5 md:grid-cols-2">
          <Seccion titulo="Por documento">
            <BarrasRanking
              filas={orden(sumarMapas(resumen, "porDocumento"), (k) => DOCUMENTO[k] ?? k)}
              vacio="Sin ventas en el período."
            />
          </Seccion>
          <Seccion titulo="Por método de pago">
            <BarrasRanking
              filas={orden(metodos, (k) => ETIQUETA_METODO[k as MetodoPago] ?? k)}
              vacio="El método de pago se registra en las ventas con catálogo."
            />
          </Seccion>
        </div>
      </>
    );
  } else if (tab === "productos") {
    const productos = new Map((await listarProductos(tenant.id)).map((p) => [p.id, p.nombre]));
    contenido = (
      <div className="grid gap-5 md:grid-cols-2">
        <Seccion titulo="Productos más vendidos">
          <BarrasRanking
            filas={orden(sumarMapas(resumen, "porProducto"), (k) => productos.get(k) ?? "Producto eliminado", 10)}
            vacio="Sin ventas de productos en el período."
          />
        </Seccion>
        <Seccion titulo="Ventas por categoría">
          <BarrasRanking filas={orden(sumarMapas(resumen, "porCategoria"), (k) => k)} vacio="Sin ventas en el período." />
        </Seccion>
      </div>
    );
  } else if (tab === "insumos") {
    const catalogo = await listarProductos(tenant.id);
    const consumido = sumarMapas(resumen, "porInsumo");
    const comprado = sumarMapas(resumen, "porCompra");
    const unidades = sumarMapas(resumen, "porUnidades");
    const filas = catalogo
      .filter((p) => p.tipo === "insumo" || comprado[p.id] || consumido[p.id])
      .sort((a, b) => (consumido[b.id] ?? 0) - (consumido[a.id] ?? 0) || a.nombre.localeCompare(b.nombre, "es"));
    const preparados = catalogo.filter((p) => esPreparado(p) && unidades[p.id]);
    contenido = (
      <>
        <Seccion titulo="Insumos: comprado vs consumido">
          {filas.length === 0 ? (
            <p className="py-4 text-sm text-neutral-500">Aún no hay insumos. Créalos en Inventario con el tipo «Insumo».</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Insumo</th>
                    <th className="px-3 py-2 text-right font-medium">Comprado</th>
                    <th className="px-3 py-2 text-right font-medium">Consumido en ventas</th>
                    <th className="py-2 pl-3 text-right font-medium">Stock actual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filas.map((p) => {
                    const u = p.unidad === "kg" ? "kg" : "unid.";
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3">{p.nombre}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{fmtCantidad(comprado[p.id] ?? 0)} {u}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{fmtCantidad(consumido[p.id] ?? 0)} {u}</td>
                        <td className={`py-2.5 pl-3 text-right font-medium tabular-nums ${p.stock <= p.stockMinimo ? "text-red-700" : ""}`}>
                          {p.stock <= p.stockMinimo ? "▲ " : ""}{fmtCantidad(p.stock)} {u}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            El consumo sale de las recetas de lo vendido. Si el stock real difiere del que ves aquí, hubo merma o un error: ajústalo en el inventario.
          </p>
        </Seccion>
        <Seccion titulo="Preparados despachados">
          <BarrasRanking
            filas={preparados.map((p) => ({ nombre: p.nombre, valor: unidades[p.id] })).sort((a, b) => b.valor - a.valor)}
            formato={(n) => `${fmtCantidad(n)} unid.`}
            porcentaje={false}
            vacio="Sin preparados vendidos en el período."
          />
        </Seccion>
      </>
    );
  } else if (tab === "turnos") {
    const turnos = await listarTurnos(tenant.id, dias[0], dias[dias.length - 1]);
    const cerrados = turnos.filter((t) => t.estado === "cerrado");
    const neto = r2(cerrados.reduce((a, t) => a + (t.diferencia ?? 0), 0));
    contenido = (
      <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Tarjeta etiqueta="Turnos cerrados" valor={String(cerrados.length)} icono={<IconoRecibo />} chip="celeste" />
          <Tarjeta
            etiqueta="Diferencia neta de caja"
            valor={soles(neto)}
            tono={neto < 0 ? "alerta" : "neutro"}
            detalle={neto === 0 ? "Todo cuadra" : neto < 0 ? "Faltante acumulado" : "Sobrante acumulado"}
            icono={<IconoMoneda />}
            chip={neto < 0 ? "rojo" : "verde"}
          />
        </div>
        <Seccion titulo="Cierres de caja">
          <TablaTurnos turnos={turnos} />
        </Seccion>
      </>
    );
  } else {
    contenido = (
      <Seccion titulo={`Ganancia de los últimos ${rango} días`}>
        <GraficoArea nombre="Ganancia" datos={serie("ganancia")} />
        <p className="mt-2 text-xs text-neutral-500">
          Venta menos costo de compra de los productos del catálogo. Las líneas sin costo no suman.
        </p>
      </Seccion>
    );
  }

  return (
    <Pagina titulo="Reportes" subtitulo={`Últimos ${rango} días`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-2" aria-label="Tipo de reporte">
          {pestanas.map((p) => (
            <Link key={p} href={href(p, rango)} className={chip(p === tab)} aria-current={p === tab ? "page" : undefined}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </Link>
          ))}
        </nav>
        <nav className="flex gap-2" aria-label="Período">
          {[7, 30].map((r) => (
            <Link key={r} href={href(tab, r)} className={chip(r === rango)} aria-current={r === rango ? "true" : undefined}>
              {r} días
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tarjeta etiqueta="Total vendido" valor={soles(total)} icono={<IconoMoneda />} chip="ambar" />
        <Tarjeta etiqueta="Comprobantes" valor={String(n)} detalle={`Ticket promedio ${soles(n ? total / n : 0)}`} icono={<IconoRecibo />} chip="celeste" />
        {conCatalogo && m.includes("compras") && (
          <Tarjeta etiqueta="Compras" valor={soles(compras)} detalle="Gasto en mercadería e insumos" icono={<IconoCompras />} chip="acento" />
        )}
        {conCatalogo && (
          <Tarjeta
            etiqueta="Ganancia"
            valor={soles(ganancia)}
            icono={<IconoTendencia />}
            chip="verde"
            detalle={total ? `Margen ${Math.round((ganancia / total) * 100)} %` : undefined}
          />
        )}
      </div>

      {contenido}
    </Pagina>
  );
}
