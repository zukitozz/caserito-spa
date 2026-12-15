import { NextResponse } from "next/server";
import { z } from "zod";
import { tenantActual } from "@/lib/auth/session";
import { crearProducto, productoSchema, validarProducto } from "@/lib/catalogo/repo";

const body = productoSchema.extend({ stock: z.number().min(0).max(1_000_000).default(0) });

export async function POST(req: Request) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!tenant.perfil.modulos.includes("inventario")) {
    return NextResponse.json({ error: "Inventario no habilitado para este negocio" }, { status: 403 });
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });

  const { stock, ...datos } = parsed.data;
  const invalido = validarProducto(datos);
  if (invalido) return NextResponse.json({ error: invalido }, { status: 422 });
  const producto = await crearProducto(tenant.id, datos, stock);
  return NextResponse.json(producto, { status: 201 });
}
