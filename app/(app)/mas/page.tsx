import { tenantRequerido } from "@/lib/auth/session";
import { BotonSalir } from "@/components/BotonSalir";
import { Pagina } from "@/components/ui/Pagina";
import { Seccion } from "@/components/ui/Tarjeta";

export default async function MasPage() {
  const tenant = await tenantRequerido();
  const filas: [string, string][] = [
    ["Negocio", tenant.nombre],
    ["RUC", tenant.ruc],
    ["Código de negocio", tenant.id],
    ["Nivel", tenant.perfil.nivel],
    ["Serie boleta", tenant.series.boleta],
    ["Serie factura", tenant.series.factura],
    ["Serie nota de despacho", tenant.series.nota_despacho],
  ];

  return (
    <Pagina titulo="Más">
      <div className="grid max-w-3xl gap-5">
        <Seccion titulo="Tu negocio">
          <dl className="divide-y divide-neutral-100">
            {filas.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
                <dt className="text-neutral-500">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Seccion>

        <Seccion titulo="Colores">
          <div className="flex gap-6 text-sm">
            {(
              [
                ["Marca", tenant.marca.marca],
                ["Acento", tenant.marca.acento],
              ] as const
            ).map(([k, c]) => (
              <div key={k} className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-full border border-neutral-200" style={{ background: c }} />
                <span>
                  {k} <span className="text-neutral-500">{c}</span>
                </span>
              </div>
            ))}
          </div>
        </Seccion>

        <div className="md:hidden">
          <BotonSalir />
        </div>
      </div>
    </Pagina>
  );
}
