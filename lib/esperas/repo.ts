import { randomUUID } from "node:crypto";
import { GetCommand, PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import type { z } from "zod";
import type { Cobro } from "@/lib/payhub/client";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";
import type { ventaSchema } from "@/lib/ventas/schema";

/** Lo que hace falta para emitir la venta cuando el cobro se confirme */
export type VentaEspera = Pick<z.infer<typeof ventaSchema>, "documento" | "receptor" | "items" | "pagos">;

export type EstadoEspera =
  | "esperando" // cobro creado, el cliente aún no yapea
  | "pagado" // PayHub detectó el pago; falta que el cajero confirme que es el suyo
  | "expirado"
  | "ambiguo" // dos pagos calzan: solo confirmación manual
  | "confirmada" // el cajero confirmó (PayHub o manual); se emite el comprobante
  | "emitida"
  | "cancelada";

export type Espera = {
  id: string;
  estado: EstadoEspera;
  /** Hora de Lima "YYYY-MM-DDTHH:mm:ss" */
  creadaEn: string;
  cobroId: string;
  /** Parte de la venta que se paga con Yape */
  monto: number;
  /** Lo que debe yapear el cliente (monto + céntimos de ajuste) */
  montoACobrar: number;
  /** ISO UTC */
  expiraEn: string;
  pagador?: string;
  conciliadoEn?: string;
  confirmadaPor?: "payhub" | "manual";
  numeracion?: string;
  total: number;
  resumen: string;
  venta: VentaEspera;
};

const SK = (id: string) => `E#${id}`;
const DIAS_TTL = 7;

/** Estados que siguen requiriendo atención del cajero */
export const ESPERA_ACTIVA: EstadoEspera[] = ["esperando", "pagado", "expirado", "ambiguo", "confirmada"];

const aEspera = (i: Record<string, unknown>): Espera => ({
  id: String(i.sk).slice(2),
  estado: i.estado as EstadoEspera,
  creadaEn: i.creadaEn as string,
  cobroId: i.cobroId as string,
  monto: i.monto as number,
  montoACobrar: i.montoACobrar as number,
  expiraEn: i.expiraEn as string,
  pagador: i.pagador as string | undefined,
  conciliadoEn: i.conciliadoEn as string | undefined,
  confirmadaPor: i.confirmadaPor as Espera["confirmadaPor"],
  numeracion: i.numeracion as string | undefined,
  total: i.total as number,
  resumen: i.resumen as string,
  venta: i.venta as VentaEspera,
});

const ttl = () => Math.floor(Date.now() / 1000) + DIAS_TTL * 24 * 3600;

export async function crearEspera(
  tenantId: string,
  d: { venta: VentaEspera; total: number; resumen: string; monto: number; creadaEn: string },
  cobro: Cobro,
  id: string = randomUUID().slice(0, 8),
): Promise<Espera> {
  const item = {
    pk: claveTenant(tenantId),
    sk: SK(id),
    estado: "esperando" as const,
    creadaEn: d.creadaEn,
    cobroId: cobro.cobroId,
    monto: d.monto,
    montoACobrar: Number(cobro.montoACobrar),
    expiraEn: cobro.expiraEn,
    total: d.total,
    resumen: d.resumen,
    venta: d.venta,
    ttl: ttl(),
  };
  if (usaDynamo()) await db().send(new PutCommand({ TableName: nombreTabla(), Item: item }));
  return aEspera(item);
}

export async function obtenerEspera(tenantId: string, id: string): Promise<Espera | null> {
  if (!usaDynamo()) return null;
  const { Item } = await db().send(
    new GetCommand({ TableName: nombreTabla(), Key: { pk: claveTenant(tenantId), sk: SK(id) }, ConsistentRead: true }),
  );
  return Item ? aEspera(Item) : null;
}

/** Todas las esperas vigentes del negocio, la más antigua primero (la que lleva más tiempo esperando). */
export async function listarEsperas(tenantId: string): Promise<Espera[]> {
  if (!usaDynamo()) return [];
  const { Items = [] } = await db().send(
    new QueryCommand({
      TableName: nombreTabla(),
      KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)",
      ExpressionAttributeValues: { ":pk": claveTenant(tenantId), ":p": "E#" },
      ConsistentRead: true,
    }),
  );
  return Items.map(aEspera).sort((a, b) => a.creadaEn.localeCompare(b.creadaEn));
}

/** Cambia el estado solo si el actual está entre `desde` (evita pisar una confirmación concurrente). */
async function transicion(
  tenantId: string,
  id: string,
  desde: EstadoEspera[],
  set: Record<string, unknown>,
): Promise<boolean> {
  const campos = Object.keys(set);
  try {
    await db().send(
      new UpdateCommand({
        TableName: nombreTabla(),
        Key: { pk: claveTenant(tenantId), sk: SK(id) },
        UpdateExpression: `SET ${campos.map((_, i) => `#c${i} = :v${i}`).join(", ")}`,
        ConditionExpression: `attribute_exists(pk) AND #estado IN (${desde.map((_, i) => `:d${i}`).join(", ")})`,
        ExpressionAttributeNames: { "#estado": "estado", ...Object.fromEntries(campos.map((c, i) => [`#c${i}`, c])) },
        ExpressionAttributeValues: {
          ...Object.fromEntries(campos.map((c, i) => [`:v${i}`, set[c]])),
          ...Object.fromEntries(desde.map((d, i) => [`:d${i}`, d])),
        },
      }),
    );
    return true;
  } catch (e) {
    if ((e as Error).name === "ConditionalCheckFailedException") return false;
    throw e;
  }
}

/** Refleja el estado que informa PayHub. CONCILIADO → "pagado": el cajero todavía debe confirmar. */
export async function aplicarCobro(tenantId: string, e: Espera, cobro: Cobro): Promise<void> {
  if (e.estado !== "esperando") return;
  if (cobro.estado === "CONCILIADO") {
    await transicion(tenantId, e.id, ["esperando"], {
      estado: "pagado",
      conciliadoEn: cobro.conciliadoEn ?? new Date().toISOString(),
      ...(cobro.pagador ? { pagador: cobro.pagador } : {}),
    });
  } else if (cobro.estado === "EXPIRADO") {
    await transicion(tenantId, e.id, ["esperando"], { estado: "expirado" });
  } else if (cobro.estado === "AMBIGUO") {
    await transicion(tenantId, e.id, ["esperando"], { estado: "ambiguo" });
  }
}

/**
 * El cajero confirma que ese pago es el de esta venta.
 * `payhub`: solo si PayHub ya lo concilió. `manual`: también cuando no hay conciliación (se pidió el PIN).
 */
export const confirmarEspera = (tenantId: string, id: string, por: "payhub" | "manual") =>
  transicion(
    tenantId,
    id,
    por === "payhub" ? ["pagado"] : ["esperando", "pagado", "expirado", "ambiguo"],
    { estado: "confirmada", confirmadaPor: por },
  );

export const cancelarEspera = (tenantId: string, id: string) =>
  transicion(tenantId, id, ["esperando", "expirado", "ambiguo"], { estado: "cancelada" });

/** Nuevo cobro para la misma venta (el anterior expiró o quedó ambiguo). */
export const reiniciarCobro = (tenantId: string, id: string, cobro: Cobro) =>
  transicion(tenantId, id, ["esperando", "expirado", "ambiguo"], {
    estado: "esperando",
    cobroId: cobro.cobroId,
    montoACobrar: Number(cobro.montoACobrar),
    expiraEn: cobro.expiraEn,
  });

export async function marcarEmitida(tenantId: string, id: string, numeracion: string): Promise<void> {
  if (!usaDynamo()) return;
  await transicion(tenantId, id, ["confirmada", "emitida"], { estado: "emitida", numeracion });
}

/** Cuántas esperas siguen sin resolver (se usa para impedir cerrar el turno). */
export async function esperasActivas(tenantId: string): Promise<number> {
  return (await listarEsperas(tenantId)).filter((e) => ESPERA_ACTIVA.includes(e.estado)).length;
}
