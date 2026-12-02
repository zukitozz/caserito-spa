import { NextResponse } from "next/server";
import { tenantActual } from "@/lib/auth/session";
import { ConsultaNoConfigurada, consultarDocumento } from "@/lib/consulta-doc/client";

export async function GET(req: Request) {
  if (!(await tenantActual())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const numero = new URL(req.url).searchParams.get("numero") ?? "";
  if (!/^(\d{8}|\d{11})$/.test(numero)) {
    return NextResponse.json({ error: "Ingresa un DNI (8) o RUC (11 dígitos)" }, { status: 400 });
  }

  try {
    return NextResponse.json(await consultarDocumento(numero));
  } catch (e) {
    if (e instanceof ConsultaNoConfigurada) {
      return NextResponse.json({ error: e.message, manual: true }, { status: 501 });
    }
    return NextResponse.json({ error: "No se pudo consultar el documento", manual: true }, { status: 502 });
  }
}
