import { perfilSchema, type Perfil } from "./schema";

/** Plantillas base. Un perfil de cliente se clona de una plantilla y se ajusta. */
export const plantillas: Record<string, Perfil> = {
  /** Nivel 1: monto libre */
  basico: perfilSchema.parse({
    nivel: "basico",
    documentos: ["nota_despacho", "boleta", "factura"],
    pasos: [
      { tipo: "tipo_documento" },
      { tipo: "cliente" },
      { tipo: "monto" },
      { tipo: "voucher" },
    ],
    modulos: ["resumen", "reportes"],
  }),
  /** Nivel 2: catálogo con stock. Primero se eligen los productos y recién después el tipo de comprobante */
  catalogo: perfilSchema.parse({
    nivel: "catalogo",
    documentos: ["nota_despacho", "boleta", "factura"],
    pasos: [
      { tipo: "productos" },
      { tipo: "tipo_documento" },
      { tipo: "cliente" },
      { tipo: "voucher" },
    ],
    modulos: ["resumen", "reportes", "inventario", "alertas", "compras", "turnos"],
  }),
};
