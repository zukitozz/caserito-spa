import Link from "next/link";
import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos, stockBajo } from "@/lib/catalogo/repo";
import { cantidad } from "@/lib/format";
import { etiquetaUnidad, Inicial } from "@/components/inventario/comunes";
import { claseBotonSecundario, Pagina } from "@/components/ui/Pagina";

export default async function AlertasPage() {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("alertas")) redirect("/venta");

  const bajos = (await listarProductos(tenant.id))
    .filter(stockBajo)
    .sort((a, b) => a.stock - a.stockMinimo - (b.stock - b.stockMinimo));

  return (
    <Pagina titulo="Alertas" subtitulo={bajos.length ? `${bajos.length} productos con stock bajo` : undefined}>
      {bajos.length === 0 ? (
        <p className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-neutral-600">
          Todo en orden: ningún producto está bajo su stock mínimo.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {bajos.map((p) => (
            <li key={p.id}>
              <Link
                href={`/inventario/${p.id}`}
                className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 hover:border-neutral-300"
              >
                <Inicial nombre={p.nombre} categoria={p.categoria} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.nombre}</p>
                  <p className="text-sm text-neutral-500">
                    {p.stock <= 0 ? "Sin stock" : `Solo quedan ${cantidad(p.stock)} ${etiquetaUnidad(p.unidad)}`}
                    {" · "}mínimo {cantidad(p.stockMinimo)}
                  </p>
                  <p className="text-sm font-medium text-red-700">▲ Stock bajo</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/inventario" className={`${claseBotonSecundario} self-start`}>
        Ver todos los productos
      </Link>
    </Pagina>
  );
}
