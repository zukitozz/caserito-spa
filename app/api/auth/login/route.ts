import { NextResponse } from "next/server";
import { z } from "zod";
import { estaBloqueado, limpiar, registrarFallo } from "@/lib/auth/limite";
import { verificarPin } from "@/lib/auth/pin";
import { COOKIE_SESION, crearToken, duracionSesionSegundos } from "@/lib/auth/session";
import { obtenerTenant } from "@/lib/tenants/repo";

const body = z.object({
  negocio: z.string().regex(/^[a-z0-9-]{2,30}$/),
  pin: z.string().regex(/^\d{4}$/),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });
  const { negocio, pin } = parsed.data;

  // Un PIN de 4 dígitos solo resiste con límite por negocio (ataque distribuido) y por IP.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const claves = [`n#${negocio}`, `ip#${ip}`];
  if ((await Promise.all(claves.map(estaBloqueado))).some(Boolean)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }

  const tenant = await obtenerTenant(negocio);
  if (!tenant || !verificarPin(pin, tenant.pinHash)) {
    await Promise.all(claves.map(registrarFallo));
    return NextResponse.json({ error: "Negocio o PIN incorrecto" }, { status: 401 });
  }

  await Promise.all(claves.map(limpiar));
  // nombre y colores no son secretos: el login los recuerda para mostrarse con la marca del negocio
  const res = NextResponse.json({ ok: true, nombre: tenant.nombre, marca: tenant.marca });
  res.cookies.set(COOKIE_SESION, crearToken(tenant.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: duracionSesionSegundos,
  });
  return res;
}
