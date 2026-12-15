import { NextResponse } from "next/server";
import { tenantActual } from "@/lib/auth/session";
import { fechaLima } from "@/lib/facturacion/builder";
import { esperasActivas } from "@/lib/esperas/repo";
import { cerrarTurno, cierreSchema } from "@/lib/turnos/repo";

/** Cierra el turno abierto con el efectivo contado en caja. */
export async function POST(req: Request) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!tenant.perfil.modulos.includes("turnos")) {
    return NextResponse.json({ error: "Turnos no habilitado para este negocio" }, { status: 403 });
  }
  const parsed = cierreSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });

  if ((await esperasActivas(tenant.id)) > 0) {
    return NextResponse.json({ error: "Hay cobros Yape en espera. Resuélvelos (confirma, reintenta o cancela) antes de cerrar el turno." }, { status: 409 });
  }
  const turno = await cerrarTurno(tenant.id, parsed.data, fechaLima(new Date()));
  if (!turno) return NextResponse.json({ error: "No hay un turno abierto" }, { status: 409 });
  return NextResponse.json({ id: turno.id, diferencia: turno.diferencia });
}
