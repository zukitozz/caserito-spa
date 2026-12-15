import { NextResponse } from "next/server";
import { tenantActual } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { compraSchema, registrarCompra } from "@/lib/compras/repo";
import { fechaLima } from "@/lib/facturacion/builder";

export async function POST(req: Request) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!tenant.perfil.modulos.includes("compras")) {
    return NextResponse.json({ error: "Compras no habilitado para este negocio" }, { status: 403 });
  }

  const parsed = compraSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });

  const hoy = fechaLima(new Date()).slice(0, 10);
  const fecha = parsed.data.fecha ?? hoy;
  if (fecha > hoy) return NextResponse.json({ error: "La fecha de la compra está en el futuro" }, { status: 422 });

  const catalogo = new Map((await listarProductos(tenant.id)).map((p) => [p.id, p]));
  if (parsed.data.items.some((l) => !catalogo.has(l.productoId))) {
    return NextResponse.json({ error: "Un producto de la compra ya no existe" }, { status: 422 });
  }

  try {
    const compra = await registrarCompra(tenant.id, { ...parsed.data, fecha }, catalogo);
    return NextResponse.json(compra, { status: 201 });
  } catch (e) {
    console.error(`No se pudo registrar la compra de ${tenant.id}`, e);
    return NextResponse.json({ error: "No se pudo registrar la compra" }, { status: 500 });
  }
}
