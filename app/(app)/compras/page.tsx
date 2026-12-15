import Link from "next/link";
import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarCompras } from "@/lib/compras/repo";
import { hoyLima, sumarDias } from "@/lib/fechas";
import { cantidad, r2, soles } from "@/lib/format";
import { IconoSumar } from "@/components/ui/Iconos";
import { claseBotonAccion, Pagina } from "@/components/ui/Pagina";

export default async function ComprasPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("compras")) redirect("/venta");

  const rango = (await searchParams).r === "90" ? 90 : 30;
  const hoy = hoyLima();
  const compras = await listarCompras(tenant.id, sumarDias(hoy, -(rango - 1)), hoy);
  const total = r2(compras.reduce((a, c) => a + c.total, 0));
  const chip = (on: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium ${on ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-700"}`;

  return (
    <Pagina
      titulo="Compras"
      subtitulo={`${compras.length} compras · ${soles(total)} en los últimos ${rango} días`}
      acciones={
        <Link href="/compras/nueva" className={claseBotonAccion}>
          <IconoSumar width={18} height={18} />
          <span className="hidden sm:inline">Registrar compra</span>
          <span className="sm:hidden">Nueva</span>
        </Link>
      }
    >
      <nav className="flex gap-2" aria-label="Período">
        {[30, 90].map((r) => (
          <Link key={r} href={`/compras?r=${r}`} className={chip(r === rango)} aria-current={r === rango ? "true" : undefined}>
            {r} días
          </Link>
        ))}
      </nav>

      {compras.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-neutral-500">
          Aún no hay compras en este período. Registra la primera.
        </p>
      ) : (
        <ul className="flex max-w-3xl flex-col gap-3">
          {compras.map((c) => (
            <li key={c.id}>
              <details className="rounded-2xl border border-neutral-200 bg-white p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{c.proveedor || "Sin proveedor"}</p>
                    <p className="text-sm text-neutral-500">
                      {c.fecha}
                      {c.documento ? ` · ${c.documento}` : ""} · {c.items.length} {c.items.length === 1 ? "ítem" : "ítems"}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{soles(c.total)}</span>
                </summary>
                <ul className="mt-3 divide-y divide-neutral-100 text-sm">
                  {c.items.map((l, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span>
                        {l.nombre}
                        <span className="block text-xs text-neutral-500">
                          {cantidad(l.cantidad)} {l.presentacion || "×"}
                          {l.rinde !== 1 ? ` · ${cantidad(l.unidades)} ${l.unidad === "kg" ? "kg" : "unid."}` : ""}
                        </span>
                      </span>
                      <span className="tabular-nums">{soles(l.costoTotal)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
