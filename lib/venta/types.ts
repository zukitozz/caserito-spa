import type { TipoDocumento } from "@/lib/perfiles/schema";

export type Receptor = {
  /** SUNAT: "1" DNI, "6" RUC, "0" sin documento */
  tipoDocumento: "0" | "1" | "6";
  numeroDocumento: string;
  razonSocial: string;
};

export const CLIENTE_VARIOS: Receptor = {
  tipoDocumento: "0",
  numeroDocumento: "00000000",
  razonSocial: "CLIENTES VARIOS",
};

export type ItemVenta = {
  descripcion: string;
  cantidad: number;
  /** Precio unitario con IGV */
  precioUnitario: number;
  /** Producto del catálogo (el servidor usa su nombre y precio) */
  productoId?: string;
};

export type Venta = {
  documento: TipoDocumento | null;
  receptor: Receptor | null;
  items: ItemVenta[];
  total: number;
};

export type ResultadoEmision = {
  documento: TipoDocumento;
  numeracion: string;
  total: number;
  fecha: string;
  receptor: Receptor;
  descripcion: string;
  /** Líneas del comprobante (una sola en el flujo de monto libre) */
  items: ItemVenta[];
  /** Estado devuelto por facturador-api; null para nota de despacho */
  estado: string | null;
  /** Aviso para el vendedor (observaciones de SUNAT, comprobante aún en proceso) */
  aviso: string | null;
  /** Cadena del QR oficial de SUNAT; null si no aplica o aún no existe */
  qr: string | null;
};
