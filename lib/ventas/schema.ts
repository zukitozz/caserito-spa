import { z } from "zod";
import { tipoDocumentoSchema } from "@/lib/perfiles/schema";
import { METODOS_PAGO } from "./tipos";

/** Cuerpo de una venta a emitir (el mismo que se guarda en una espera de cobro Yape). */
export const ventaSchema = z.object({
  documento: tipoDocumentoSchema,
  receptor: z
    .object({
      tipoDocumento: z.enum(["0", "1", "6"]),
      numeroDocumento: z.string().min(1).max(15),
      razonSocial: z.string().min(1).max(200),
    })
    .nullable(),
  items: z
    .array(
      z.object({
        descripcion: z.string().min(1).max(200),
        cantidad: z.number().positive().max(100_000),
        precioUnitario: z.number().positive(),
        /** Producto del catálogo: el servidor usa SU nombre y precio, no los del cliente */
        productoId: z.string().regex(/^[0-9a-f]{8}$/).optional(),
      }),
    )
    .min(1)
    .max(50),
  metodoPago: z.enum(METODOS_PAGO).optional(),
  /** Pago combinado: varios métodos cuyos montos suman el total */
  pagos: z.array(z.object({ metodo: z.enum(METODOS_PAGO), monto: z.number().positive().max(10_000_000) })).min(1).max(4).optional(),
  /** Para reintentar: el MISMO número y la misma fecha del primer intento */
  numeracion: z.string().regex(/^[A-Z0-9]{4}-\d{1,8}$/).optional(),
  fechaEmision: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/).optional(),
});
