import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { tenantActual } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { aplicarCobro, crearEspera, ESPERA_ACTIVA, listarEsperas } from "@/lib/esperas/repo";
import { publicaEspera } from "@/lib/esperas/publica";
import { fechaLima } from "@/lib/facturacion/builder";
import { r2 } from "@/lib/format";
import { consultarCobro, crearCobro, PayHubError, payhubActivo } from "@/lib/payhub/client";
import { turnoActivo } from "@/lib/turnos/repo";
import { ventaSchema } from "@/lib/ventas/schema";

const DOCUMENTO: Record<string, string> = { nota_despacho: "Nota de despacho", boleta: "Boleta", factura: "Factura" };

/** Esperas vigentes. Aprovecha para preguntar a PayHub por las que siguen esperando el pago. */
export async function GET() {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!payhubActivo()) return NextResponse.json({ activo: false, esperas: [] });

  let esperas = await listarEsperas(tenant.id);
  const pendientes = esperas.filter((e) => e.estado === "esperando");
  if (pendientes.length) {
    const cambios = await Promise.all(
      pendientes.map(async (e) => {
        try {
          const cobro = await consultarCobro(e.cobroId);
          if (cobro && cobro.estado !== "PENDIENTE") {
            await aplicarCobro(tenant.id, e, cobro);
            return true;
          }
        } catch (err) {
          console.error(`No se pudo consultar el cobro ${e.cobroId}`, err);
        }
        return false;
      }),
    );
    if (cambios.some(Boolean)) esperas = await listarEsperas(tenant.id);
  }
  return NextResponse.json({ activo: true, esperas: esperas.filter((e) => ESPERA_ACTIVA.includes(e.estado)).map(publicaEspera) });
}

/** Deja la venta en espera y crea el cobro Yape en PayHub. */
export async function POST(req: Request) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!payhubActivo()) return NextResponse.json({ error: "El cobro con Yape verificado no está configurado" }, { status: 503 });

  const parsed = ventaSchema.pick({ documento: true, receptor: true, items: true, pagos: true }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });
  const venta = parsed.data;
  if (!tenant.perfil.documentos.includes(venta.documento)) {
    return NextResponse.json({ error: "Documento no habilitado para este negocio" }, { status: 403 });
  }
  if (tenant.perfil.modulos.includes("turnos") && !(await turnoActivo(tenant.id))) {
    return NextResponse.json({ error: "No hay un turno abierto. Ábrelo en Turnos para vender." }, { status: 409 });
  }

  // El total sale del catálogo, igual que al emitir
  const catalogo = new Map((await listarProductos(tenant.id)).map((p) => [p.id, p]));
  let total = 0;
  for (const it of venta.items) {
    const p = it.productoId ? catalogo.get(it.productoId) : undefined;
    if (it.productoId && (!p || !p.activo)) return NextResponse.json({ error: "Un producto del carrito ya no está disponible" }, { status: 422 });
    total += it.cantidad * (p ? p.precioVenta : it.precioUnitario);
  }
  total = r2(total);
  const yape = venta.pagos?.find((p) => p.metodo === "yape");
  if (!yape || !venta.pagos || Math.abs(r2(venta.pagos.reduce((a, p) => a + p.monto, 0)) - total) > 0.009) {
    return NextResponse.json({ error: "Los pagos deben incluir Yape y sumar el total de la venta" }, { status: 422 });
  }

  const id = randomUUID().slice(0, 8);
  try {
    const cobro = await crearCobro(r2(yape.monto), id);
    const nombres = venta.items.slice(0, 2).map((i) => (i.productoId ? catalogo.get(i.productoId)?.nombre : null) ?? i.descripcion);
    const resumen = `${DOCUMENTO[venta.documento]} · ${nombres.join(", ")}${venta.items.length > 2 ? ` y ${venta.items.length - 2} más` : ""}`;
    const espera = await crearEspera(
      tenant.id,
      { venta, total, resumen, monto: r2(yape.monto), creadaEn: fechaLima(new Date()) },
      cobro,
      id,
    );
    return NextResponse.json(publicaEspera(espera), { status: 201 });
  } catch (e) {
    if (e instanceof PayHubError) return NextResponse.json({ error: e.message }, { status: e.status === 409 ? 409 : 502 });
    console.error("No se pudo crear el cobro Yape", e);
    return NextResponse.json({ error: "No se pudo crear el cobro. Inténtalo de nuevo." }, { status: 502 });
  }
}
