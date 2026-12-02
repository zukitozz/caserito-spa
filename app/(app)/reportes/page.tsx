import Link from "next/link";
import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { etiquetaDia, ultimosDias } from "@/lib/fechas";
import { r2, soles } from "@/lib/format";
import { resumenPorDia, sumarMapas } from "@/lib/ventas/repo";
import { ETIQUETA_METODO, type MetodoPago } from "@/lib/ventas/tipos";
import { BarrasRanking } from "@/components/charts/BarrasRanking";
import { GraficoArea } from "@/components/charts/GraficoArea";
import { IconoMoneda, IconoRecibo, IconoTendencia } from "@/components/ui/Iconos";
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
  const pestanas = ["ventas", ...(conCatalogo ? ["productos", "ganancias"] : [])] as const;
  const tab = (pestanas as readonly string[]).includes(sp.t ?? "") ? (sp.t as (typeof pestanas)[number]) : "ventas";

  const dias = ultimosDias(rango);
  const resumen = await resumenPorDia(tenant.id, dias[0], dias[dias.length - 1]);
  const porFecha = new Map(resumen.map((d) => [d.fecha, d]));
  const total = r2(resumen.reduce((a, d) => a + d.total, 0));
  const n = resumen.reduce((a, d) => a + d.n, 0);
  const ganancia = r2(resumen.reduce((a, d) => a + d.ganancia, 0));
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
