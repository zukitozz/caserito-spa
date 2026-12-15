import { NextResponse } from "next/server";
import { z } from "zod";
import { tenantActual } from "@/lib/auth/session";
import { construirRequest, fechaLima } from "@/lib/facturacion/builder";
import {
  codigoComprobante,
  consultarComprobante,
  enviarComprobante,
  FacturadorError,
} from "@/lib/facturacion/client";
import { clasificarEstado, type ComprobanteResponse, type ConsultaResponse } from "@/lib/facturacion/types";
import { formatearNumeracion, siguienteCorrelativo } from "@/lib/correlativo";
import { costoReceta, esPreparado, listarProductos } from "@/lib/catalogo/repo";
import { turnoActivo } from "@/lib/turnos/repo";
import { registrarVenta, type LineaRegistrada } from "@/lib/ventas/repo";
import { obtenerEspera, marcarEmitida } from "@/lib/esperas/repo";
import { ventaSchema } from "@/lib/ventas/schema";
import type { PagoVenta } from "@/lib/ventas/tipos";
import { CLIENTE_VARIOS, type ItemVenta, type ResultadoEmision } from "@/lib/venta/types";

// El POST a facturador-api puede tardar más de 10 s; en Vercel Hobby el tope es 60 s.
export const maxDuration = 90;

const LIMITE_BOLETA_ANONIMA = 700;
const PLAZO_SUNAT_MS = 3 * 24 * 60 * 60 * 1000;

const body = ventaSchema.extend({
  /** Venta cuyo cobro Yape ya se confirmó: los datos salen de la espera guardada, no de este cuerpo */
  esperaId: z.string().regex(/^[0-9a-f]{8}$/).optional(),
});

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export async function POST(req: Request) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });
  let datos = parsed.data;
  if (datos.esperaId) {
    const espera = await obtenerEspera(tenant.id, datos.esperaId);
    const reintento = espera?.estado === "emitida" && espera.numeracion === datos.numeracion;
    if (!espera || (espera.estado !== "confirmada" && !reintento)) {
      return NextResponse.json({ error: "El cobro de esta venta no está confirmado" }, { status: 409 });
    }
    // Se emite lo que se guardó al crear el cobro, no lo que diga el navegador
    datos = { ...datos, ...espera.venta, metodoPago: undefined };
  }
  const { documento } = datos;

  if (!tenant.perfil.documentos.includes(documento)) {
    return NextResponse.json({ error: "Documento no habilitado para este negocio" }, { status: 403 });
  }

  // Con turnos habilitados no se vende sin un turno abierto.
  const turno = tenant.perfil.modulos.includes("turnos") ? await turnoActivo(tenant.id) : null;
  if (tenant.perfil.modulos.includes("turnos") && !turno) {
    return NextResponse.json({ error: "No hay un turno abierto. Ábrelo en Turnos para vender." }, { status: 409 });
  }

  // Líneas con producto del catálogo: nombre, precio, costo y categoría salen de la base, no del cliente.
  const lineas: LineaRegistrada[] = [];
  const conCatalogo = tenant.perfil.modulos.includes("inventario");
  const hayIds = conCatalogo && datos.items.some((i) => i.productoId);
  const catalogo = new Map((hayIds ? await listarProductos(tenant.id) : []).map((p) => [p.id, p]));
  for (const it of datos.items) {
    const p = conCatalogo && it.productoId ? catalogo.get(it.productoId) : undefined;
    if (conCatalogo && it.productoId && (!p || !p.activo || p.tipo === "insumo")) {
      return NextResponse.json({ error: "Un producto del carrito ya no está disponible" }, { status: 422 });
    }
    if (p && esPreparado(p)) {
      // Preparado: descuenta los insumos de su receta y su costo sale de ellos
      lineas.push({
        productoId: p.id,
        nombre: p.nombre,
        categoria: p.categoria,
        cantidad: it.cantidad,
        precioUnitario: p.precioVenta,
        costoUnitario: costoReceta(p, catalogo),
        consumos: p.receta.map((l) => ({ insumoId: l.insumoId, cantidad: Math.round(l.cantidad * it.cantidad * 10000) / 10000 })),
      });
      continue;
    }
    lineas.push(
      p
        ? { productoId: p.id, nombre: p.nombre, categoria: p.categoria, cantidad: it.cantidad, precioUnitario: p.precioVenta, costoUnitario: p.precioCompra }
        : { nombre: it.descripcion, cantidad: it.cantidad, precioUnitario: it.precioUnitario },
    );
  }
  const items: ItemVenta[] = lineas.map((l) => ({ descripcion: l.nombre, cantidad: l.cantidad, precioUnitario: l.precioUnitario }));

  const receptor = datos.receptor ?? CLIENTE_VARIOS;
  const total = r2(items.reduce((a, it) => a + it.cantidad * it.precioUnitario, 0));

  let pagos: PagoVenta[] | undefined = datos.pagos;
  if (pagos) {
    if (Math.abs(r2(pagos.reduce((a, p) => a + p.monto, 0)) - total) > 0.009) {
      return NextResponse.json({ error: "Los pagos no suman el total de la venta" }, { status: 422 });
    }
  } else if (datos.metodoPago) {
    pagos = [{ metodo: datos.metodoPago, monto: total }];
  }

  if (documento === "factura" && !(receptor.tipoDocumento === "6" && /^\d{11}$/.test(receptor.numeroDocumento))) {
    return NextResponse.json({ error: "La factura requiere un RUC válido" }, { status: 422 });
  }
  if (documento === "boleta" && total > LIMITE_BOLETA_ANONIMA && receptor.tipoDocumento === "0") {
    return NextResponse.json(
      { error: `Boletas mayores a S/ ${LIMITE_BOLETA_ANONIMA} requieren identificar al cliente` },
      { status: 422 },
    );
  }

  // Fecha de la venta: la del dispositivo (Lima) si viene; se acota para no aceptar fechas absurdas.
  const ahora = new Date();
  const fecha = datos.fechaEmision ?? fechaLima(ahora);
  if (documento !== "nota_despacho") {
    const t = Date.parse(`${fecha}-05:00`);
    if (t > ahora.getTime() + 5 * 60_000) {
      return NextResponse.json({ error: "La fecha de emisión está en el futuro" }, { status: 422 });
    }
    if (t < ahora.getTime() - PLAZO_SUNAT_MS) {
      return NextResponse.json(
        { error: "Pasaron más de 3 días: SUNAT ya no recibe este comprobante. Emite uno nuevo." },
        { status: 422 },
      );
    }
  }

  const serie = tenant.series[documento];
  let numeracion = datos.numeracion;
  if (numeracion && !numeracion.startsWith(`${serie}-`)) {
    return NextResponse.json({ error: "Numeración no corresponde a la serie del negocio" }, { status: 422 });
  }
  numeracion ??= formatearNumeracion(serie, await siguienteCorrelativo(tenant.id, serie));

  const resultado: ResultadoEmision = {
    documento,
    numeracion,
    total,
    fecha,
    receptor,
    descripcion: tenant.perfil.descripcionComprobante,
    items,
    estado: null,
    aviso: null,
    qr: null,
  };

  /** Resumen, reportes y stock. Idempotente por numeración; un fallo aquí no invalida lo ya emitido. */
  const registrar = async (estado: string | null) => {
    try {
      await registrarVenta(tenant.id, {
        numeracion,
        documento,
        fecha,
        total,
        metodoPago: pagos?.length === 1 ? pagos[0].metodo : undefined,
        pagos,
        receptor,
        items: lineas,
        estado,
        turnoId: turno?.id ?? null,
      });
    } catch (e) {
      console.error(`No se pudo registrar la venta ${numeracion} de ${tenant.id}`, e);
    }
  };

  // La nota de despacho es un documento interno: no se envía a facturador-api.
  if (documento === "nota_despacho") {
    await registrar(null);
    if (datos.esperaId) await marcarEmitida(tenant.id, datos.esperaId, numeracion);
    return NextResponse.json(resultado, { status: 201 });
  }

  const tipo = documento === "factura" ? "FACTURA" : "BOLETA";
  const payload = construirRequest({ tipo, numeracion, fechaEmision: fecha, receptor, items });

  let r: ComprobanteResponse | ConsultaResponse;
  try {
    r = await enviarComprobante(tenant.rucFacturador ?? tenant.ruc, payload);
  } catch (e) {
    if (e instanceof FacturadorError && e.status < 500) {
      // 4xx (p. ej. 422): dato inválido, no se reintenta igual.
      return NextResponse.json({ error: e.message, numeracion, fecha, definitivo: true }, { status: e.status });
    }
    // 502 o timeout: no asumir que falló. Consultar; 404 = no llegó, se reenvía el mismo número.
    try {
      const existente = await consultarComprobante(tenant.rucFacturador ?? tenant.ruc, codigoComprobante(tipo, numeracion));
      if (!existente) throw new Error("no llegó");
      r = existente;
    } catch {
      return NextResponse.json(
        { error: "No se pudo confirmar la emisión. Reintenta: se usará el mismo número.", numeracion, fecha },
        { status: 502 },
      );
    }
  }

  const clase = clasificarEstado(r.estado);
  if (clase === "rechazado" || clase === "anulado") {
    return NextResponse.json(
      {
        error: r.descripcion_error ?? r.des_obse ?? "Comprobante rechazado",
        numeracion,
        fecha,
        // Un rechazo por contenido se corrige y se reenvía; reintentar igual da lo mismo.
        definitivo: true,
      },
      { status: 422 },
    );
  }
  if (clase === "error") {
    return NextResponse.json(
      { error: r.descripcion_error ?? "Error al generar el comprobante. Reintenta.", numeracion, fecha },
      { status: 502 },
    );
  }

  // Si se recuperó por consulta tras un timeout, la respuesta no trae `qr`.
  const qr = "qr" in r ? r.qr : null;
  const aviso =
    clase === "en_proceso"
      ? "El comprobante está en proceso en SUNAT."
      : r.estado === "aceptado_con_observaciones"
        ? r.des_obse
        : null;

  // TODO: guardar `r.xml` (S3) para consulta y conciliación.
  await registrar(r.estado);
  if (datos.esperaId) await marcarEmitida(tenant.id, datos.esperaId, numeracion);
  return NextResponse.json(
    { ...resultado, estado: r.estado, aviso, qr },
    { status: 201 },
  );
}
