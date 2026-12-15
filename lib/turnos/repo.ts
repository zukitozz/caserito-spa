import { randomUUID } from "node:crypto";
import { GetCommand, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { cache } from "react";
import { z } from "zod";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";
import { r2 } from "@/lib/format";
import { PREFIJOS, type CampoMapa } from "@/lib/ventas/repo";

export const aperturaSchema = z.object({
  responsable: z.string().trim().min(1).max(60),
  efectivoInicial: z.number().min(0).max(1_000_000),
});
export const cierreSchema = z.object({
  efectivoContado: z.number().min(0).max(10_000_000),
  observaciones: z.string().trim().max(300).default(""),
});

export type Turno = {
  id: string;
  estado: "abierto" | "cerrado";
  /** Hora de Lima "YYYY-MM-DDTHH:mm:ss" */
  abiertoEn: string;
  cerradoEn: string | null;
  responsable: string;
  efectivoInicial: number;
  total: number;
  n: number;
  ganancia: number;
  porDocumento: Record<string, number>;
  porMetodo: Record<string, number>;
  porCategoria: Record<string, number>;
  porProducto: Record<string, number>;
  porUnidades: Record<string, number>;
  porInsumo: Record<string, number>;
  porCompra: Record<string, number>;
  /** Efectivo que debería haber en caja: inicial + ventas en efectivo */
  efectivoEsperado: number;
  efectivoContado: number | null;
  /** contado − esperado (negativo = faltante) */
  diferencia: number | null;
  observaciones: string;
};

const SK_ACTIVO = "TA";

const aTurno = (i: Record<string, unknown>): Turno => {
  const t: Turno = {
    id: String(i.sk).slice(2),
    estado: i.estado === "cerrado" ? "cerrado" : "abierto",
    abiertoEn: i.abiertoEn as string,
    cerradoEn: (i.cerradoEn as string) ?? null,
    responsable: (i.responsable as string) ?? "",
    efectivoInicial: (i.efectivoInicial as number) ?? 0,
    total: (i.t as number) ?? 0,
    n: (i.n as number) ?? 0,
    ganancia: (i.g as number) ?? 0,
    porDocumento: {},
    porMetodo: {},
    porCategoria: {},
    porProducto: {},
    porUnidades: {},
    porInsumo: {},
    porCompra: {},
    efectivoEsperado: 0,
    efectivoContado: (i.efectivoContado as number) ?? null,
    diferencia: (i.diferencia as number) ?? null,
    observaciones: (i.observaciones as string) ?? "",
  };
  for (const [k, val] of Object.entries(i)) {
    for (const [pre, destino] of Object.entries(PREFIJOS) as [string, CampoMapa][]) {
      if (k.startsWith(pre)) t[destino][k.slice(pre.length)] = val as number;
    }
  }
  t.efectivoEsperado = r2(t.efectivoInicial + (t.porMetodo.efectivo ?? 0));
  return t;
};

/** Turno abierto del negocio, o null. Uno a la vez por negocio. */
export const turnoActivo = cache(async (tenantId: string): Promise<Turno | null> => {
  if (!usaDynamo()) return null;
  const pk = claveTenant(tenantId);
  const { Item: ptr } = await db().send(new GetCommand({ TableName: nombreTabla(), Key: { pk, sk: SK_ACTIVO } }));
  if (!ptr?.turnoId) return null;
  const { Item } = await db().send(new GetCommand({ TableName: nombreTabla(), Key: { pk, sk: `S#${ptr.turnoId}` } }));
  return Item && Item.estado === "abierto" ? aTurno(Item) : null;
});

/** Abre un turno. Devuelve null si ya hay uno abierto. */
export async function abrirTurno(
  tenantId: string,
  datos: z.infer<typeof aperturaSchema>,
  ahoraLima: string,
): Promise<Turno | null> {
  const pk = claveTenant(tenantId);
  // El id empieza con la fecha-hora: así los turnos se listan en orden cronológico
  const id = `${ahoraLima}#${randomUUID().slice(0, 6)}`;
  try {
    await db().send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: nombreTabla(),
              Item: { pk, sk: SK_ACTIVO, turnoId: id },
              ConditionExpression: "attribute_not_exists(pk)",
            },
          },
          {
            Put: {
              TableName: nombreTabla(),
              Item: {
                pk,
                sk: `S#${id}`,
                estado: "abierto",
                abiertoEn: ahoraLima,
                responsable: datos.responsable,
                efectivoInicial: datos.efectivoInicial,
              },
            },
          },
        ],
      }),
    );
  } catch (e) {
    if ((e as Error).name === "TransactionCanceledException") return null;
    throw e;
  }
  return aTurno({ pk, sk: `S#${id}`, estado: "abierto", abiertoEn: ahoraLima, ...datos });
}

/** Cierra el turno abierto con el efectivo contado. Devuelve el turno cerrado, o null si ya no estaba abierto. */
export async function cerrarTurno(
  tenantId: string,
  datos: z.infer<typeof cierreSchema>,
  ahoraLima: string,
): Promise<Turno | null> {
  const actual = await turnoActivo(tenantId);
  if (!actual) return null;
  const pk = claveTenant(tenantId);
  const diferencia = r2(datos.efectivoContado - actual.efectivoEsperado);
  try {
    await db().send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: nombreTabla(),
              Key: { pk, sk: `S#${actual.id}` },
              UpdateExpression:
                "SET estado = :c, cerradoEn = :en, efectivoContado = :ct, diferencia = :df, observaciones = :ob",
              ConditionExpression: "estado = :ab",
              ExpressionAttributeValues: {
                ":c": "cerrado",
                ":ab": "abierto",
                ":en": ahoraLima,
                ":ct": datos.efectivoContado,
                ":df": diferencia,
                ":ob": datos.observaciones,
              },
            },
          },
          { Delete: { TableName: nombreTabla(), Key: { pk, sk: SK_ACTIVO } } },
        ],
      }),
    );
  } catch (e) {
    if ((e as Error).name === "TransactionCanceledException") return null;
    throw e;
  }
  return obtenerTurno(tenantId, actual.id);
}

export async function obtenerTurno(tenantId: string, id: string): Promise<Turno | null> {
  if (!usaDynamo()) return null;
  const { Item } = await db().send(
    new GetCommand({ TableName: nombreTabla(), Key: { pk: claveTenant(tenantId), sk: `S#${id}` } }),
  );
  return Item ? aTurno(Item) : null;
}

/** Turnos que abrieron entre dos fechas "YYYY-MM-DD" (inclusive), el más reciente primero. */
export async function listarTurnos(tenantId: string, desde: string, hasta: string): Promise<Turno[]> {
  if (!usaDynamo()) return [];
  const out: Turno[] = [];
  let key: Record<string, unknown> | undefined;
  do {
    const r = await db().send(
      new QueryCommand({
        TableName: nombreTabla(),
        KeyConditionExpression: "pk = :pk AND sk BETWEEN :a AND :b",
        ExpressionAttributeValues: { ":pk": claveTenant(tenantId), ":a": `S#${desde}`, ":b": `S#${hasta}~` },
        ExclusiveStartKey: key,
      }),
    );
    out.push(...(r.Items ?? []).map(aTurno));
    key = r.LastEvaluatedKey;
  } while (key);
  return out.sort((a, b) => b.abiertoEn.localeCompare(a.abiertoEn));
}
