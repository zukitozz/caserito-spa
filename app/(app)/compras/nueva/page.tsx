import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { esPreparado, listarProductos } from "@/lib/catalogo/repo";
import { hoyLima } from "@/lib/fechas";
import { FormCompra } from "@/components/compras/FormCompra";
import { Pagina } from "@/components/ui/Pagina";

export default async function NuevaCompraPage() {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("compras")) redirect("/venta");
  // Los preparados no se compran: se arman con insumos
  const items = (await listarProductos(tenant.id)).filter((p) => p.activo && !esPreparado(p));

  return (
    <Pagina titulo="Registrar compra" volver="/compras" subtitulo="El stock sube y se actualiza el último costo">
      <FormCompra items={items} hoy={hoyLima()} />
    </Pagina>
  );
}
