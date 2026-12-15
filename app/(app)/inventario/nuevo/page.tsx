import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { FormProducto } from "@/components/inventario/FormProducto";
import { Pagina } from "@/components/ui/Pagina";

export default async function NuevoProductoPage() {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("inventario")) redirect("/venta");
  const todos = await listarProductos(tenant.id);
  const categorias = [...new Set(todos.map((p) => p.categoria))];

  return (
    <Pagina titulo="Nuevo producto" volver="/inventario">
      <FormProducto categorias={categorias} insumos={todos.filter((p) => p.tipo === "insumo" && p.activo)} />
    </Pagina>
  );
}
