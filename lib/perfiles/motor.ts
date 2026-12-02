import type { Paso, Perfil, TipoDocumento } from "./schema";

export type ReglaCliente = "obligatorio" | "opcional";

/** Factura exige receptor real (SUNAT rechaza con 2800); boleta y nota de despacho no. */
export function reglaCliente(doc: TipoDocumento | null): ReglaCliente {
  return doc === "factura" ? "obligatorio" : "opcional";
}

/**
 * Pasos que realmente se muestran para un documento elegido.
 * - Si el perfil admite un solo documento, el paso de selección se omite.
 */
export function pasosEfectivos(perfil: Perfil): Paso[] {
  return perfil.pasos.filter(
    (p) => !(p.tipo === "tipo_documento" && perfil.documentos.length === 1),
  );
}

/** Documento inicial cuando el perfil solo permite uno. */
export function documentoUnico(perfil: Perfil): TipoDocumento | null {
  return perfil.documentos.length === 1 ? perfil.documentos[0] : null;
}
