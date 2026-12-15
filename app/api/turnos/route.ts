import { NextResponse } from "next/server";
import { tenantActual } from "@/lib/auth/session";
import { fechaLima } from "@/lib/facturacion/builder";
import { abrirTurno, aperturaSchema } from "@/lib/turnos/repo";

/** Abre un turno. 409 si ya hay uno abierto. */
export async function POST(req: Request) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!tenant.perfil.modulos.includes("turnos")) {
    return NextResponse.json({ error: "Turnos no habilitado para este negocio" }, { status: 403 });
  }
  const parsed = aperturaSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });

  const turno = await abrirTurno(tenant.id, parsed.data, fechaLima(new Date()));
  if (!turno) return NextResponse.json({ error: "Ya hay un turno abierto" }, { status: 409 });
  return NextResponse.json({ id: turno.id }, { status: 201 });
}
