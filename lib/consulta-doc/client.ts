/**
 * Consulta de DNI/RUC. La especificación del servicio está pendiente: cuando se
 * defina, solo hay que ajustar `consultarDocumento` (URL, auth y mapeo de campos).
 */
export type DatosDocumento = {
  tipoDocumento: "1" | "6";
  numeroDocumento: string;
  razonSocial: string;
};

export class ConsultaNoConfigurada extends Error {}

export async function consultarDocumento(numero: string): Promise<DatosDocumento> {
  const base = process.env.CONSULTA_DOC_URL;
  if (!base) throw new ConsultaNoConfigurada("Servicio de consulta DNI/RUC no configurado");

  // TODO: reemplazar por el contrato real del servicio.
  const res = await fetch(`${base.replace(/\/$/, "")}/${numero}`, {
    headers: process.env.CONSULTA_DOC_TOKEN
      ? { Authorization: `Bearer ${process.env.CONSULTA_DOC_TOKEN}` }
      : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Consulta falló (${res.status})`);
  const data = await res.json();
  return {
    tipoDocumento: numero.length === 11 ? "6" : "1",
    numeroDocumento: numero,
    razonSocial: String(data.razonSocial ?? data.nombre ?? ""),
  };
}
