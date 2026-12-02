import { QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";
import { r2 } from "@/lib/format";
import type { MetodoPago } from "./tipos";

export type LineaRegistrada = {
  productoId?: string;
  nombre: string;
  categoria?: string;
  cantidad: number;
  precioUnitario: number;
  /** Costo de compra unitario (con IGV), si el producto lo tiene */
  costoUnitario?: number;
};

export type VentaRegistrada = {
  numeracion: string;
  documento: string;
  /** Hora de Lima, "YYYY-MM-DDTHH:mm:ss" */
  fecha: string;
  total: number;
  metodoPago?: MetodoPago;
  receptor: { tipoDocumento: string; numeroDocumento: string; razonSocial: string };
  items: LineaRegistrada[];
  estado: string | null;
};

export type ResumenDia = {
  fecha: string;
  total: number;
  n: number;
  ganancia: number;
  porDocumento: Record<string, number>;
  porMetodo: Record<string, number>;
  porCategoria: Record<string, number>;
  porProducto: Record<string, number>;
};

/**
 * Registra la venta y sus agregados del día en UNA transacción:
 * - V#<numeración>: el registro (la condición lo vuelve idempotente: reenviar el mismo número no duplica)
 * - D#<fecha>: agregados diarios para resumen y reportes (consultas baratas aun con 2000 ventas/día)
 * - P#<id>: descuenta el stock
 * Devuelve false si esa numeración ya estaba registrada.
 */
export async function registrarVenta(tenantId: string, v: VentaRegistrada): Promise<boolean> {
  if (!usaDynamo()) return true;
  const pk = claveTenant(tenantId);
  const fecha = v.fecha.slice(0, 10);

  const suma: Record<string, number> = { t: v.total, n: 1 };
  const acumular = (k: string, x: number) => (suma[k] = r2((suma[k] ?? 0) + x));
  let ganancia = 0;
  const stock = new Map<string, number>();
  acumular(`d_${v.documento}`, v.total);
  if (v.metodoPago) acumular(`m_${v.metodoPago}`, v.total);
  for (const it of v.items) {
    const monto = r2(it.cantidad * it.precioUnitario);
    if (it.categoria) acumular(`c_${it.categoria}`, monto);
    if (it.productoId) {
      acumular(`p_${it.productoId}`, monto);
      stock.set(it.productoId, (stock.get(it.productoId) ?? 0) + it.cantidad);
    }
    if (it.costoUnitario !== undefined) ganancia += monto - r2(it.cantidad * it.costoUnitario);
  }
  if (ganancia) suma.g = r2(ganancia);

  const claves = Object.keys(suma);
  try {
    await db().send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: nombreTabla(),
              Item: { pk, sk: `V#${v.numeracion}`, ...v },
              ConditionExpression: "attribute_not_exists(pk)",
            },
          },
          {
            // Actividad reciente (ordenada por hora); expira sola a los 3 días vía ttl
            Put: {
              TableName: nombreTabla(),
              Item: {
                pk,
                sk: `H#${v.fecha}#${v.numeracion}`,
                numeracion: v.numeracion,
                documento: v.documento,
                fecha: v.fecha,
                total: v.total,
                metodoPago: v.metodoPago,
                ttl: Math.floor(Date.now() / 1000) + 3 * 24 * 3600,
              },
            },
          },
          {
            Update: {
              TableName: nombreTabla(),
              Key: { pk, sk: `D#${fecha}` },
              UpdateExpression: `ADD ${claves.map((_, i) => `#a${i} :x${i}`).join(", ")}`,
              ExpressionAttributeNames: Object.fromEntries(claves.map((k, i) => [`#a${i}`, k])),
              ExpressionAttributeValues: Object.fromEntries(claves.map((k, i) => [`:x${i}`, suma[k]])),
            },
          },
          ...[...stock].map(([id, cant]) => ({
            Update: {
              TableName: nombreTabla(),
              Key: { pk, sk: `P#${id}` },
              UpdateExpression: "ADD stock :menos",
              ExpressionAttributeValues: { ":menos": -cant },
            },
          })),
        ],
      }),
    );
    return true;
  } catch (e) {
    const err = e as Error & { CancellationReasons?: { Code?: string }[] };
    if (err.name === "TransactionCanceledException" && err.CancellationReasons?.[0]?.Code === "ConditionalCheckFailed") {
      return false;
    }
    throw e;
  }
}

export type VentaReciente = {
  numeracion: string;
  documento: string;
  fecha: string;
  total: number;
  metodoPago?: MetodoPago;
};

/** Las últimas ventas de un día (más reciente primero). */
export async function ventasRecientes(tenantId: string, dia: string, limite = 6): Promise<VentaReciente[]> {
  if (!usaDynamo()) return [];
  const { Items = [] } = await db().send(
    new QueryCommand({
      TableName: nombreTabla(),
      KeyConditionExpression: "pk = :pk AND begins_with(sk, :h)",
      ExpressionAttributeValues: { ":pk": claveTenant(tenantId), ":h": `H#${dia}` },
      ScanIndexForward: false,
      Limit: limite,
    }),
  );
  return Items.map((i) => ({
    numeracion: i.numeracion,
    documento: i.documento,
    fecha: i.fecha,
    total: i.total,
    metodoPago: i.metodoPago,
  }));
}

const PREFIJOS = { d_: "porDocumento", m_: "porMetodo", c_: "porCategoria", p_: "porProducto" } as const;

/** Agregados diarios entre dos fechas "YYYY-MM-DD" (inclusive). Los días sin ventas no aparecen. */
export async function resumenPorDia(tenantId: string, desde: string, hasta: string): Promise<ResumenDia[]> {
  if (!usaDynamo()) return [];
  const { Items = [] } = await db().send(
    new QueryCommand({
      TableName: nombreTabla(),
      KeyConditionExpression: "pk = :pk AND sk BETWEEN :a AND :b",
      ExpressionAttributeValues: { ":pk": claveTenant(tenantId), ":a": `D#${desde}`, ":b": `D#${hasta}` },
    }),
  );
  return Items.map((it) => {
    const dia: ResumenDia = {
      fecha: String(it.sk).slice(2),
      total: it.t ?? 0,
      n: it.n ?? 0,
      ganancia: it.g ?? 0,
      porDocumento: {},
      porMetodo: {},
      porCategoria: {},
      porProducto: {},
    };
    for (const [k, val] of Object.entries(it)) {
      for (const [pre, destino] of Object.entries(PREFIJOS)) {
        if (k.startsWith(pre)) dia[destino][k.slice(pre.length)] = val as number;
      }
    }
    return dia;
  });
}

/** Suma los mapas de varios días (para rankings del período). */
export function sumarMapas(dias: ResumenDia[], campo: "porDocumento" | "porMetodo" | "porCategoria" | "porProducto") {
  const out: Record<string, number> = {};
  for (const d of dias) for (const [k, x] of Object.entries(d[campo])) out[k] = r2((out[k] ?? 0) + x);
  return out;
}
