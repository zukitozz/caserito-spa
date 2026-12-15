import Link from "next/link";
import { tenantRequerido } from "@/lib/auth/session";
import { payhubActivo } from "@/lib/payhub/client";
import { turnoActivo } from "@/lib/turnos/repo";
import { claseBotonAccion, Pagina } from "@/components/ui/Pagina";
import { listarProductos } from "@/lib/catalogo/repo";
import { FlujoVenta } from "@/components/venta/FlujoVenta";

export default async function VentaPage() {
  const tenant = await tenantRequerido();
  if (tenant.perfil.modulos.includes("turnos") && !(await turnoActivo(tenant.id))) {
    return (
      <Pagina titulo="Venta">
        <div className="flex max-w-md flex-col items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="font-medium">No hay un turno abierto.</p>
          <p className="text-sm text-neutral-500">Abre el turno con el efectivo inicial de la caja para empezar a vender.</p>
          <Link href="/turnos" className={claseBotonAccion}>
            Abrir turno
          </Link>
        </div>
      </Pagina>
    );
  }
  const conProductos = tenant.perfil.pasos.some((p) => p.tipo === "productos");
  const productos = conProductos ? await listarProductos(tenant.id) : [];

  return (
    <FlujoVenta
      perfil={tenant.perfil}
      productos={productos}
      yapeVerificado={payhubActivo()}
      negocio={{ nombre: tenant.nombre, ruc: tenant.ruc, qrPagoUrl: null /* TODO: servir tenant.qrPagoKey desde S3 con el menú de configuración */ }}
    />
  );
}
