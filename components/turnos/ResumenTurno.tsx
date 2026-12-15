import type { Producto } from "@/lib/catalogo/repo";
import type { Turno } from "@/lib/turnos/repo";
import { cantidad, soles } from "@/lib/format";
import { ETIQUETA_METODO, type MetodoPago } from "@/lib/ventas/tipos";
import { BarrasRanking } from "@/components/charts/BarrasRanking";
import { IconoMoneda, IconoRecibo, IconoTendencia } from "@/components/ui/Iconos";
import { Seccion, Tarjeta } from "@/components/ui/Tarjeta";

const DOCUMENTO: Record<string, string> = { nota_despacho: "Nota de despacho", boleta: "Boleta", factura: "Factura" };
const ordenar = (m: Record<string, number>, nombre: (k: string) => string, n = 10) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, valor]) => ({ nombre: nombre(k), valor }));

/** Resumen de un turno (abierto o cerrado): ventas, caja, productos despachados e insumos consumidos. */
export function ResumenTurno({ turno, catalogo }: { turno: Turno; catalogo: Producto[] }) {
  const porId = new Map(catalogo.map((p) => [p.id, p]));
  const nombre = (id: string) => porId.get(id)?.nombre ?? "Producto eliminado";
  const unidad = (id: string) => (porId.get(id)?.unidad === "kg" ? "kg" : "unid.");
  const efectivo = turno.porMetodo.efectivo ?? 0;
  const cerrado = turno.estado === "cerrado";
  const dif = turno.diferencia ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tarjeta etiqueta="Total vendido" valor={soles(turno.total)} icono={<IconoMoneda />} chip="ambar" />
        <Tarjeta
          etiqueta="Comprobantes"
          valor={String(turno.n)}
          detalle={`Ticket promedio ${soles(turno.n ? turno.total / turno.n : 0)}`}
          icono={<IconoRecibo />}
          chip="celeste"
        />
        <Tarjeta etiqueta="Ganancia" valor={soles(turno.ganancia)} detalle="Según costo de compra" icono={<IconoTendencia />} chip="verde" />
      </div>

      <Seccion titulo="Caja (efectivo)">
        <dl className="divide-y divide-neutral-100 text-sm">
          {(
            [
              ["Efectivo inicial", soles(turno.efectivoInicial)],
              ["Ventas en efectivo", soles(efectivo)],
              ["Efectivo esperado", soles(turno.efectivoEsperado)],
              ...(cerrado ? ([["Efectivo contado", soles(turno.efectivoContado ?? 0)]] as [string, string][]) : []),
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5">
              <dt className="text-neutral-500">{k}</dt>
              <dd className="font-medium tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {cerrado && (
          <p
            role="status"
            className={`mt-3 rounded-xl p-3 text-sm font-semibold ${
              dif === 0 ? "bg-green-50 text-green-800" : dif < 0 ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"
            }`}
          >
            {dif === 0 ? "✓ Caja cuadrada" : dif < 0 ? `▼ Faltante de ${soles(-dif)}` : `▲ Sobrante de ${soles(dif)}`}
          </p>
        )}
        {turno.observaciones && <p className="mt-3 text-sm text-neutral-600">Observaciones: {turno.observaciones}</p>}
      </Seccion>

      <div className="grid gap-5 md:grid-cols-2">
        <Seccion titulo="Por método de pago">
          <BarrasRanking
            filas={ordenar(turno.porMetodo, (k) => ETIQUETA_METODO[k as MetodoPago] ?? k)}
            vacio="Sin ventas en el turno."
          />
        </Seccion>
        <Seccion titulo="Por documento">
          <BarrasRanking filas={ordenar(turno.porDocumento, (k) => DOCUMENTO[k] ?? k)} vacio="Sin ventas en el turno." />
        </Seccion>
        <Seccion titulo="Productos despachados">
          <BarrasRanking
            filas={ordenar(turno.porUnidades, nombre)}
            formato={(n) => cantidad(n)}
            porcentaje={false}
            vacio="Sin productos vendidos en el turno."
          />
        </Seccion>
        <Seccion titulo="Insumos consumidos">
          <ul className="flex flex-col gap-2 text-sm">
            {Object.entries(turno.porInsumo).length === 0 && <li className="text-neutral-500">Sin consumo de insumos en el turno.</li>}
            {Object.entries(turno.porInsumo)
              .sort((a, b) => b[1] - a[1])
              .map(([id, n]) => (
                <li key={id} className="flex justify-between gap-3">
                  <span className="truncate">{nombre(id)}</span>
                  <span className="shrink-0 tabular-nums text-neutral-600">
                    {cantidad(n)} {unidad(id)}
                  </span>
                </li>
              ))}
          </ul>
        </Seccion>
      </div>
    </div>
  );
}
