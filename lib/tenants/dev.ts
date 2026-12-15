import { hashPin } from "@/lib/auth/pin";
import { plantillas } from "@/lib/perfiles/plantillas";
import type { Perfil, TipoDocumento } from "@/lib/perfiles/schema";
import { MARCA_DEFECTO, type Marca } from "@/lib/tema";

export type Tenant = {
  /** Código de negocio: también es la clave en DynamoDB (T#<id>) */
  id: string;
  nombre: string;
  ruc: string;
  /** RUC con el que se emite en facturador-api, si difiere del RUC mostrado (p. ej. demo con RUC de pruebas) */
  rucFacturador?: string;
  /** scrypt$salt$hash, nunca el PIN en claro */
  pinHash: string;
  perfil: Perfil;
  series: Record<TipoDocumento, string>;
  /** Clave del objeto S3 con la imagen del QR de pago (Yape/Plin/banco) */
  qrPagoKey: string | null;
  /** Colores del negocio (marca + acento); el resto de la paleta se deriva */
  marca: Marca;
};

/** Tenant de desarrollo, usado solo cuando no hay CASERITO_TABLE. */
export function tenantDev(): Tenant {
  return {
    id: "dev",
    nombre: process.env.DEV_TENANT_NOMBRE ?? "Negocio de prueba",
    ruc: process.env.DEV_TENANT_RUC ?? "20609785269",
    pinHash: hashPin(process.env.DEV_TENANT_PIN ?? "1234"),
    perfil: plantillas.basico,
    series: { nota_despacho: "ND01", boleta: "B001", factura: "F001" },
    qrPagoKey: null,
    marca: MARCA_DEFECTO,
  };
}
