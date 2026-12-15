import Link from "next/link";
import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos, stockBajo } from "@/lib/catalogo/repo";
import { etiquetaDia, hoyLima, saludo, ultimosDias } from "@/lib/fechas";
import { soles } from "@/lib/format";
import { resumenPorDia, ventasRecientes } from "@/lib/ventas/repo";
import { describirPagos, ETIQUETA_METODO } from "@/lib/ventas/tipos";
import { GraficoArea } from "@/components/charts/GraficoArea";
import {
  IconoAlertas,
  IconoInventario,
  IconoMoneda,
  IconoRecibo,
  IconoReportes,
  IconoTendencia,
  IconoVenta,
} from "@/components/ui/Iconos";
import { Pagina } from "@/components/ui/Pagina";
import { MiniBarras, Seccion, Tarjeta, Variacion, type ColorChip } from "@/components/ui/Tarjeta";

const DOC: Record<string, { nombre: string; chip: string }> = {
  boleta: { nombre: "Boleta", chip: "bg-green-500 text-white" },
  factura: { nombre: "Factura", chip: "bg-sky-400 text-sky-950" },
  nota_despacho: { nombre: "Nota de despacho", chip: "bg-amber-400 text-amber-950" },
};

export default async function InicioPage() {
  const tenant = await tenantRequerido();
  const m = tenant.perfil.modulos;
  if (!m.includes("resumen")) redirect("/venta");

  const dias = ultimosDias(7);
  const [resumen, recientes, productos] = await Promise.all([
    resumenPorDia(tenant.id, dias[0], dias[6]),
    ventasRecientes(tenant.id, hoyLima()),
    m.includes("inventario") ? listarProductos(tenant.id) : Promise.resolve(null),
  ]);
  const porFecha = new Map(resumen.map((d) => [d.fecha, d]));
  const hoy = porFecha.get(dias[6]);
  const ayer = porFecha.get(dias[5]);
  const bajos = productos?.filter(stockBajo).length ?? 0;
  const ticket = hoy && hoy.n ? hoy.total / hoy.n : 0;

  const accesos: { href: string; etiqueta: string; icono: React.ReactNode; chip: ColorChip }[] = [
    { href: "/venta", etiqueta: "Nueva venta", icono: <IconoVenta />, chip: "acento" },
    ...(m.includes("inventario") ? [{ href: "/inventario", etiqueta: "Inventario", icono: <IconoInventario />, chip: "celeste" as const }] : []),
    ...(m.includes("alertas") ? [{ href: "/alertas", etiqueta: "Alertas", icono: <IconoAlertas />, chip: "rojo" as const }] : []),
    ...(m.includes("reportes") ? [{ href: "/reportes", etiqueta: "Reportes", icono: <IconoReportes />, chip: "marca" as const }] : []),
  ];
  const chips: Record<ColorChip, string> = {
    marca: "bg-brand text-brand-fg",
    acento: "bg-accent text-accent-fg",
    ambar: "bg-amber-400 text-amber-950",
    celeste: "bg-sky-400 text-sky-950",
    verde: "bg-green-500 text-white",
    rojo: "bg-red-500 text-white",
  };

  return (
    <Pagina titulo={saludo()} subtitulo={`Resumen de ${tenant.nombre}`}>
      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tarjeta
              etiqueta="Ventas hoy"
              valor={soles(hoy?.total ?? 0)}
              detalle={<Variacion actual={hoy?.total ?? 0} anterior={ayer?.total ?? 0} contra="vs ayer" />}
              icono={<IconoMoneda />}
              chip="ambar"
            />
            <Tarjeta
              etiqueta="Comprobantes hoy"
              valor={String(hoy?.n ?? 0)}
              detalle={`Ticket promedio ${soles(ticket)}`}
              icono={<IconoRecibo />}
              chip="celeste"
            />
            {productos ? (
              <>
                <Tarjeta
                  etiqueta="Ganancia hoy"
                  valor={soles(hoy?.ganancia ?? 0)}
                  detalle="Según costo de compra"
                  icono={<IconoTendencia />}
                  chip="verde"
                />
                <Tarjeta
                  etiqueta="Stock bajo"
                  valor={String(bajos)}
                  tono={bajos ? "alerta" : "neutro"}
                  detalle={`de ${productos.filter((p) => p.activo).length} productos`}
                  icono={<IconoAlertas />}
                  chip="rojo"
                />
              </>
            ) : (
              <Tarjeta
                etiqueta="Comprobantes (7 días)"
                valor={String(resumen.reduce((a, d) => a + d.n, 0))}
                extra={<MiniBarras valores={dias.map((f) => porFecha.get(f)?.n ?? 0)} />}
              />
            )}
          </div>

          <Seccion titulo="Ventas de los últimos 7 días">
            {resumen.length ? (
              <GraficoArea
                nombre="Ventas"
                datos={dias.map((f) => ({ etiqueta: etiquetaDia(f), titulo: etiquetaDia(f), valor: porFecha.get(f)?.total ?? 0 }))}
              />
            ) : (
              <p className="py-6 text-center text-sm text-neutral-500">Aún no hay ventas registradas esta semana.</p>
            )}
          </Seccion>

          <section>
            <h2 className="mb-3 font-semibold">Accesos rápidos</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {accesos.map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-4 text-sm font-medium shadow-sm hover:border-neutral-300"
                >
                  <span className={`grid h-11 w-11 place-items-center rounded-xl ${chips[a.chip]}`}>{a.icono}</span>
                  {a.etiqueta}
                </Link>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-3">
          <h2 className="font-semibold">Actividad de hoy</h2>
          {recientes.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-300 p-5 text-center text-sm text-neutral-500">
              Todavía no hay ventas hoy.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recientes.map((v) => {
                const d = DOC[v.documento] ?? { nombre: v.documento, chip: "bg-neutral-200" };
                return (
                  <li key={v.numeracion} className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${d.chip}`}>
                      <IconoRecibo width={20} height={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {d.nombre} {v.numeracion}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {v.fecha.slice(11, 16)}
                        {v.pagos?.length ? ` · ${describirPagos(v.pagos, false)}` : v.metodoPago ? ` · ${ETIQUETA_METODO[v.metodoPago]}` : ""}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{soles(v.total)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </Pagina>
  );
}
