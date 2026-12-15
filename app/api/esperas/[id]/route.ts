import { NextResponse } from "next/server";
import { z } from "zod";
import { estaBloqueado, limpiar, registrarFallo } from "@/lib/auth/limite";
import { verificarPin } from "@/lib/auth/pin";
import { tenantActual } from "@/lib/auth/session";
import { aplicarCobro, cancelarEspera, confirmarEspera, obtenerEspera, reiniciarCobro } from "@/lib/esperas/repo";
import { consultarCobro, crearCobro, PayHubError, payhubActivo } from "@/lib/payhub/client";

const body = z.object({
  accion: z.enum(["confirmar", "cancelar", "reintentar"]),
  /** PIN de la sesión: solo para confirmar a mano un pago que PayHub no conciliado */
  pin: z.string().regex(/^\d{4}$/).optional(),
});

export async function POST(req: Request, ctx: RouteContext<"/api/esperas/[id]">) {
  const tenant = await tenantActual();
  if (!tenant) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!payhubActivo()) return NextResponse.json({ error: "El cobro con Yape verificado no está configurado" }, { status: 503 });

  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!/^[0-9a-f]{8}$/.test(id) || !parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });
  const { accion, pin } = parsed.data;

  let espera = await obtenerEspera(tenant.id, id);
  if (!espera) return NextResponse.json({ error: "Cobro no encontrado" }, { status: 404 });
  const conflicto = (m: string) => NextResponse.json({ error: m }, { status: 409 });

  try {
    if (accion === "cancelar") {
      if (!(await cancelarEspera(tenant.id, id))) return conflicto("Este cobro ya no se puede cancelar");
      return NextResponse.json({ ok: true });
    }

    if (accion === "reintentar") {
      const cobro = await crearCobro(espera.monto, id);
      if (!(await reiniciarCobro(tenant.id, id, cobro))) return conflicto("Este cobro ya no admite un nuevo intento");
      return NextResponse.json({ ok: true });
    }

    // confirmar. Si ya estaba confirmada (p. ej. falló la emisión), se devuelve para reintentar la emisión.
    if (espera.estado === "confirmada") return NextResponse.json({ ok: true, venta: espera.venta });
    if (espera.estado === "emitida" || espera.estado === "cancelada") return conflicto("Este cobro ya se cerró");

    if (pin) {
      // Confirmación manual: el cajero asegura haber visto el Yape. Cuesta el PIN, con límite de intentos.
      const clave = `pin#${tenant.id}`;
      if (await estaBloqueado(clave)) return NextResponse.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
      if (!verificarPin(pin, tenant.pinHash)) {
        await registrarFallo(clave);
        return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });
      }
      await limpiar(clave);
      if (!(await confirmarEspera(tenant.id, id, "manual"))) return conflicto("Este cobro ya no se puede confirmar");
      console.warn(`Cobro ${id} de ${tenant.id} confirmado a mano (S/ ${espera.montoACobrar})`);
      return NextResponse.json({ ok: true, venta: espera.venta });
    }

    // Confirmación normal: PayHub debe haberlo conciliado (se vuelve a preguntar, no se confía en el navegador).
    if (espera.estado === "esperando") {
      const cobro = await consultarCobro(espera.cobroId);
      if (cobro) await aplicarCobro(tenant.id, espera, cobro);
      espera = (await obtenerEspera(tenant.id, id)) ?? espera;
    }
    if (espera.estado !== "pagado") return conflicto("PayHub aún no confirma este pago");
    if (!(await confirmarEspera(tenant.id, id, "payhub"))) return conflicto("Este cobro ya no se puede confirmar");
    return NextResponse.json({ ok: true, venta: espera.venta });
  } catch (e) {
    if (e instanceof PayHubError) return NextResponse.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
