import { z } from "zod";

export const tipoDocumentoSchema = z.enum(["nota_despacho", "boleta", "factura"]);
export type TipoDocumento = z.infer<typeof tipoDocumentoSchema>;

export const pasoSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("tipo_documento") }),
  /** Carrito con productos del catálogo; la unidad (unid/kg) la define cada producto */
  z.object({ tipo: z.literal("productos") }),
  z.object({
    tipo: z.literal("cliente"),
    fuente: z.enum(["api_dni_ruc", "manual"]).default("api_dni_ruc"),
  }),
  z.object({ tipo: z.literal("monto") }),
  /** Emite el documento, imprime el voucher y muestra el QR de pago */
  z.object({ tipo: z.literal("voucher") }),
]);
export type Paso = z.infer<typeof pasoSchema>;

/** Secciones de la app que el perfil habilita (la venta siempre está) */
export const moduloSchema = z.enum(["resumen", "reportes", "inventario", "alertas", "compras", "turnos"]);
export type Modulo = z.infer<typeof moduloSchema>;

export const perfilSchema = z.object({
  nivel: z.string().min(1),
  documentos: z.array(tipoDocumentoSchema).min(1),
  descripcionComprobante: z.string().min(1).max(60).default("CONSUMO"),
  pasos: z.array(pasoSchema).min(1),
  modulos: z.array(moduloSchema).default(["resumen", "reportes"]),
});
export type Perfil = z.infer<typeof perfilSchema>;
