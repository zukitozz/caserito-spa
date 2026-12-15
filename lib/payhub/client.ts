/**
 * Cliente de PayHub (cobros Yape). Solo servidor: el secreto nunca llega al navegador.
 * Spec: crear un cobro esperado, consultarlo, y marcar la venta pagada SOLO cuando devuelve CONCILIADO.
 */

export type EstadoCobro = "PENDIENTE" | "CONCILIADO" | "EXPIRADO" | "AMBIGUO";

export type Cobro = {
  cobroId: string;
  estado: EstadoCobro;
  /** Monto de la venta */
  monto: string;
  /** Lo que debe yapear el cliente (PayHub suma céntimos para distinguir cobros iguales) */
  montoACobrar: string;
  expiraEn: string;
  conciliadoEn?: string;
  pagoId?: string;
  pagador?: string;
};

export class PayHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const env = (k: string) => process.env[k]?.trim() ?? "";

/** El Yape verificado se activa solo si están las credenciales. */
export const payhubActivo = () =>
  Boolean(env("PAYHUB_API_URL") && env("PAYHUB_TOKEN_URL") && env("PAYHUB_CLIENT_ID") && env("PAYHUB_CLIENT_SECRET") && env("PAYHUB_RUC") && env("PAYHUB_PUNTO_VENTA"));

// Token de Cognito (60 min): se reutiliza mientras la instancia siga viva y se renueva ante 401.
let token: { valor: string; vence: number } | null = null;

async function obtenerToken(forzar = false): Promise<string> {
  if (!forzar && token && token.vence > Date.now() + 60_000) return token.valor;
  const basic = Buffer.from(`${env("PAYHUB_CLIENT_ID")}:${env("PAYHUB_CLIENT_SECRET")}`).toString("base64");
  const res = await fetch(env("PAYHUB_TOKEN_URL"), {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials&scope=payhub/cobros",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new PayHubError("No se pudo autenticar con PayHub", res.status);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { valor: data.access_token, vence: Date.now() + data.expires_in * 1000 };
  return token.valor;
}

async function llamar(path: string, init: RequestInit = {}): Promise<Response> {
  const pedir = async (forzar: boolean) =>
    fetch(`${env("PAYHUB_API_URL")}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${await obtenerToken(forzar)}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
    });
  let res = await pedir(false);
  if (res.status === 401) res = await pedir(true);
  return res;
}

const aCobro = (d: Record<string, unknown>): Cobro => ({
  cobroId: String(d.cobroId),
  estado: d.estado as EstadoCobro,
  monto: String(d.monto),
  montoACobrar: String(d.montoACobrar ?? d.monto),
  expiraEn: String(d.expiraEn),
  conciliadoEn: d.conciliadoEn as string | undefined,
  pagoId: d.pagoId as string | undefined,
  pagador: ((d.pago as Record<string, unknown> | undefined)?.pagador ?? d.pagador) as string | undefined,
});

/** Crea el cobro de un monto en soles (texto con 2 decimales). `referencia` = id de la espera en la app. */
export async function crearCobro(monto: number, referencia: string): Promise<Cobro> {
  const res = await llamar("/v1/cobros-esperados", {
    method: "POST",
    body: JSON.stringify({
      ruc: env("PAYHUB_RUC"),
      codigoPuntoVenta: env("PAYHUB_PUNTO_VENTA"),
      referenciaExterna: referencia,
      monto: monto.toFixed(2),
      billeteras: ["YAPE"],
      ajustarMontoUnico: true,
      expiraEnSegundos: Math.min(3600, Math.max(60, Number(env("PAYHUB_EXPIRA_SEGUNDOS")) || 300)),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.type === "sin-monto-unico"
        ? "Hay demasiados cobros pendientes por el mismo monto. Espera a que se resuelvan algunos."
        : data?.type === "punto-venta-no-autorizado"
          ? "El punto de venta no está autorizado en PayHub"
          : "PayHub rechazó el cobro";
    throw new PayHubError(msg, res.status);
  }
  return aCobro(data);
}

/** Estado actual del cobro; null si PayHub no lo conoce. */
export async function consultarCobro(cobroId: string): Promise<Cobro | null> {
  const res = await llamar(`/v1/cobros-esperados/${encodeURIComponent(cobroId)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new PayHubError("No se pudo consultar PayHub", res.status);
  return aCobro(await res.json());
}
