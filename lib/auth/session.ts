import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Tenant } from "@/lib/tenants/dev";
import { obtenerTenant } from "@/lib/tenants/repo";

export const COOKIE_SESION = "caserito_session";
const DURACION_MS = 12 * 60 * 60 * 1000;

function secreto() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET (>=16 caracteres) no configurada");
  return s;
}

const firmar = (payload: string) =>
  createHmac("sha256", secreto()).update(payload).digest("base64url");

export function crearToken(tenantId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ tid: tenantId, exp: Date.now() + DURACION_MS }),
  ).toString("base64url");
  return `${payload}.${firmar(payload)}`;
}

export function leerToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, firma] = token.split(".");
  if (!payload || !firma) return null;
  const esperada = Buffer.from(firmar(payload));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  try {
    const { tid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof tid === "string" && exp > Date.now() ? tid : null;
  } catch {
    return null;
  }
}

export const duracionSesionSegundos = DURACION_MS / 1000;

export async function tenantActual(): Promise<Tenant | null> {
  const store = await cookies();
  const tid = leerToken(store.get(COOKIE_SESION)?.value);
  return tid ? obtenerTenant(tid) : null;
}

/** Para páginas y layouts: el tenant de la sesión o redirige al login. Una consulta por petición. */
export const tenantRequerido = cache(async (): Promise<Tenant> => {
  const t = await tenantActual();
  if (!t) redirect("/login");
  return t;
});
