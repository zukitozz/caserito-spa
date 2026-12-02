import Link from "next/link";
import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { ListaInventario } from "@/components/inventario/ListaInventario";
import { IconoSumar } from "@/components/ui/Iconos";
import { claseBotonAccion, Pagina } from "@/components/ui/Pagina";

export default async function InventarioPage() {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("inventario")) redirect("/venta");
  const productos = await listarProductos(tenant.id);

  return (
    <Pagina
      titulo="Inventario"
      subtitulo={`${productos.filter((p) => p.activo).length} productos activos`}
      acciones={
        <Link href="/inventario/nuevo" className={claseBotonAccion}>
          <IconoSumar width={18} height={18} />
          <span className="hidden sm:inline">Nuevo producto</span>
          <span className="sm:hidden">Nuevo</span>
        </Link>
      }
    >
      <ListaInventario productos={productos} />
    </Pagina>
  );
}
