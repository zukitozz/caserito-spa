import { NextResponse } from "next/server";
import { z } from "zod";
import { tenantActual } from "@/lib/auth/session";
import { actualizarProducto, productoSchema, validarProducto } from "@/lib/catalogo/repo";

/** `stock` solo viene cuando el usuario lo ajustó a mano; si no, no se toca. */
const body = productoSchema.extend({ stock: z.number().min(0).max(1_000_000).optional() });

export async function PUT(req: Request, ctx: RouteContext<"/api/productos/[id]">) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!tenant.perfil.modulos.includes("inventario")) {
    return NextResponse.json({ error: "Inventario no habilitado para este negocio" }, { status: 403 });
  }

  const { id } = await ctx.params;
  if (!/^[0-9a-f]{8}$/.test(id)) return NextResponse.json({ error: "Producto inválido" }, { status: 404 });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });

  const { stock, ...datos } = parsed.data;
  const invalido = validarProducto(datos);
  if (invalido) return NextResponse.json({ error: invalido }, { status: 422 });
  const ok = await actualizarProducto(tenant.id, id, datos, stock);
  if (!ok) return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
