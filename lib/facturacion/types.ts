export type TipoComprobanteApi = "FACTURA" | "BOLETA" | "NOTA_CREDITO" | "NOTA_DEBITO";

export type ItemApi = {
  descripcion: string;
  cantidad: number;
  medida: string;
  codigo_producto: string;
  valor: number;
  valor_venta: number;
  igv_venta: number;
  precio: number;
};

export type ComprobanteRequest = {
  numeracion_comprobante: string;
  tipo_comprobante: TipoComprobanteApi;
  /** Hora de Lima, sin zona ni Z */
  fecha_emision: string;
  total: number;
  gravadas: number;
  igv: number;
  tipo_moneda: "PEN";
  receptor: { tipo_documento: string; numero_documento: string; razon_social: string };
  items: ItemApi[];
};

export type EstadoComprobante =
  | "pendiente"
  | "generado"
  | "aceptado"
  | "aceptado_con_observaciones"
  | "rechazado"
  | "error"
  | "anulado"
  | "validando"
  | "enviado";

export type ComprobanteResponse = {
  codigo: string;
  estado: EstadoComprobante;
  des_obse: string;
  hash: string | null;
  qr: string | null;
  codigo_error: string | null;
  descripcion_error: string | null;
  xml?: string | null;
  cdr?: string | null;
};

export type ConsultaResponse = {
  codigo: string;
  estado: EstadoComprobante;
  des_obse: string;
  fec_gene?: string;
  fec_envi?: string;
  codigo_error?: string | null;
  descripcion_error?: string | null;
  xml?: string | null;
  cdr?: string | null;
};

/** Cómo debe tratar Caserito un estado devuelto por facturador-api (el éxito se decide por `estado`, no por el HTTP). */
export type ClaseEstado = "ok" | "en_proceso" | "rechazado" | "error" | "anulado";

export function clasificarEstado(e: EstadoComprobante): ClaseEstado {
  switch (e) {
    case "aceptado":
    case "aceptado_con_observaciones":
    case "enviado":
    case "generado": // toda boleta queda así hasta que la API la declara en el resumen diario
      return "ok";
    case "pendiente":
    case "validando":
      return "en_proceso";
    case "rechazado":
      return "rechazado";
    case "anulado":
      return "anulado";
    default:
      return "error";
  }
}
