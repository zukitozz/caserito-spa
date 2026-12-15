import Link from "next/link";
import type { Turno } from "@/lib/turnos/repo";
import { soles } from "@/lib/format";

const hora = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}`;

/** Historial de turnos con el resultado del cierre de caja de cada uno. */
export function TablaTurnos({ turnos }: { turnos: Turno[] }) {
  if (turnos.length === 0) {
    return <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">Aún no hay turnos en este período.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
          <tr>
            <th className="px-4 py-3 font-medium">Turno</th>
            <th className="px-4 py-3 font-medium">Responsable</th>
            <th className="px-4 py-3 text-right font-medium">Ventas</th>
            <th className="px-4 py-3 text-right font-medium">Esperado</th>
            <th className="px-4 py-3 text-right font-medium">Contado</th>
            <th className="px-4 py-3 text-right font-medium">Diferencia</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {turnos.map((t) => {
            const dif = t.diferencia;
            return (
              <tr key={t.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3">
                  <Link href={`/turnos/${encodeURIComponent(t.id)}`} className="font-medium text-brand underline-offset-2 hover:underline">
                    {hora(t.abiertoEn)}
                    {t.cerradoEn ? ` – ${t.cerradoEn.slice(11, 16)}` : ""}
                  </Link>
                  {t.estado === "abierto" && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Abierto</span>}
                </td>
                <td className="px-4 py-3">{t.responsable}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {soles(t.total)} <span className="text-neutral-400">· {t.n}</span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{soles(t.efectivoEsperado)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{t.efectivoContado === null ? "—" : soles(t.efectivoContado)}</td>
                <td
                  className={`px-4 py-3 text-right font-medium tabular-nums ${
                    dif === null ? "text-neutral-400" : dif === 0 ? "text-green-700" : dif < 0 ? "text-red-700" : "text-amber-800"
                  }`}
                >
                  {dif === null ? "—" : dif === 0 ? "✓ Cuadra" : `${dif < 0 ? "▼" : "▲"} ${soles(Math.abs(dif))}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
