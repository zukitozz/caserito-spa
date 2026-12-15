import { notFound, redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { FormProducto } from "@/components/inventario/FormProducto";
import { Pagina } from "@/components/ui/Pagina";

export default async function EditarProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("inventario")) redirect("/venta");

  const { id } = await params;
  const productos = await listarProductos(tenant.id);
  const producto = productos.find((p) => p.id === id);
  if (!producto) notFound();

  return (
    <Pagina titulo="Editar producto" volver={`/inventario/${id}`}>
      <FormProducto
        producto={producto}
        categorias={[...new Set(productos.map((p) => p.categoria))]}
        insumos={productos.filter((p) => p.tipo === "insumo" && p.activo && p.id !== id)}
      />
    </Pagina>
  );
}
