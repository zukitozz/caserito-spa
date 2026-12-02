import type { ComprobanteRequest, ComprobanteResponse, ConsultaResponse } from "./types";

/**
 * Solo servidor: facturador-api no tiene autenticación ni CORS, nunca llamarlo desde el navegador.
 * El mecanismo de acceso (API key o IP) está por definir; Vercel no tiene IP fija, así que se
 * asume una API key en cabecera.
 */
function baseUrl() {
  const url = process.env.FACTURADOR_BASE_URL;
  if (!url) throw new Error("FACTURADOR_BASE_URL no configurada");
  return url.replace(/\/$/, "");
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.FACTURADOR_API_KEY) h["X-API-Key"] = process.env.FACTURADOR_API_KEY;
  return h;
}

export class FacturadorError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function leer<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = body?.detail;
    // En un 422 de campos, detail es una lista de {loc, msg, type}
    const detail = typeof d === "string" ? d : Array.isArray(d) ? d.map((x) => x.msg).join("; ") : res.statusText;
    throw new FacturadorError(detail, res.status);
  }
  return body as T;
}

/** El POST es síncrono (firma + envío a SUNAT): la guía pide un timeout de al menos 60 s. */
export const TIMEOUT_EMISION_MS = 65_000;

/**
 * Reenviar el MISMO número es seguro: la API es idempotente según el estado previo.
 * Nunca usar un número nuevo para reintentar un error, un 502 o un timeout.
 */
export async function enviarComprobante(
  ruc: string,
  payload: ComprobanteRequest,
): Promise<ComprobanteResponse> {
  const res = await fetch(`${baseUrl()}/empresas/${ruc}/comprobantes?incluir=xml`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_EMISION_MS),
  });
  return leer<ComprobanteResponse>(res);
}

/**
 * codigo = `{tipo SUNAT}-{serie}-{correlativo}`, ej. 01-F002-000002 (03 para boletas).
 * Devuelve null con 404: la API nunca recibió ese comprobante.
 */
export async function consultarComprobante(
  ruc: string,
  codigo: string,
): Promise<ConsultaResponse | null> {
  const res = await fetch(
    `${baseUrl()}/empresas/${ruc}/comprobantes/${encodeURIComponent(codigo)}`,
    { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(20_000) },
  );
  if (res.status === 404) return null;
  return leer<ConsultaResponse>(res);
}

export const codigoComprobante = (tipo: "FACTURA" | "BOLETA", numeracion: string) =>
  `${tipo === "FACTURA" ? "01" : "03"}-${numeracion}`;
