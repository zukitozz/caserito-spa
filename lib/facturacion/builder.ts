import type { ItemVenta, Receptor } from "@/lib/venta/types";
import type { ComprobanteRequest } from "./types";

const IGV = 1.18;
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const r6 = (n: number) => Math.round((n + Number.EPSILON) * 1e6) / 1e6;

/** Fecha/hora de Lima como "YYYY-MM-DDTHH:mm:ss" (el servidor corre en UTC). */
export function fechaLima(d: Date): string {
  return d
    .toLocaleString("sv-SE", { timeZone: "America/Lima" })
    .replace(" ", "T");
}

export function construirRequest(args: {
  tipo: "FACTURA" | "BOLETA";
  numeracion: string;
  /** Hora de Lima capturada al vender (no al enviar): una venta offline conserva su fecha real */
  fechaEmision: string;
  receptor: Receptor;
  items: ItemVenta[];
}): ComprobanteRequest {
  const { tipo, numeracion, fechaEmision, receptor, items } = args;

  const lineas = items.map((it) => {
    const totalLinea = r2(it.cantidad * it.precioUnitario);
    const valorVenta = r2(totalLinea / IGV);
    return {
      descripcion: it.descripcion,
      cantidad: it.cantidad,
      medida: "NIU",
      codigo_producto: "-",
      valor: r6(it.precioUnitario / IGV),
      valor_venta: valorVenta,
      igv_venta: r2(totalLinea - valorVenta),
      precio: it.precioUnitario,
    };
  });

  const total = r2(items.reduce((a, it) => a + it.cantidad * it.precioUnitario, 0));
  const gravadas = r2(lineas.reduce((a, l) => a + l.valor_venta, 0));

  return {
    numeracion_comprobante: numeracion,
    tipo_comprobante: tipo,
    fecha_emision: fechaEmision,
    total,
    gravadas,
    igv: r2(total - gravadas),
    tipo_moneda: "PEN",
    receptor: {
      tipo_documento: receptor.tipoDocumento,
      numero_documento: receptor.numeroDocumento,
      razon_social: receptor.razonSocial,
    },
    items: lineas,
  };
}
