import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { FlujoVenta } from "@/components/venta/FlujoVenta";

export default async function VentaPage() {
  const tenant = await tenantRequerido();
  const conProductos = tenant.perfil.pasos.some((p) => p.tipo === "productos");
  const productos = conProductos ? await listarProductos(tenant.id) : [];

  return (
    <FlujoVenta
      perfil={tenant.perfil}
      productos={productos}
      negocio={{ nombre: tenant.nombre, ruc: tenant.ruc, qrPagoUrl: null /* TODO: servir tenant.qrPagoKey desde S3 con el menú de configuración */ }}
    />
  );
}
