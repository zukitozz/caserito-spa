import { QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";
import { r2 } from "@/lib/format";
import type { MetodoPago, PagoVenta } from "./tipos";

export type LineaRegistrada = {
  productoId?: string;
  nombre: string;
  categoria?: string;
  cantidad: number;
  precioUnitario: number;
  /** Costo de compra unitario (con IGV), si el producto lo tiene */
  costoUnitario?: number;
  /** Insumos que descuenta esta línea (ya multiplicados por la cantidad vendida) si el producto tiene receta */
  consumos?: { insumoId: string; cantidad: number }[];
};

export type VentaRegistrada = {
  numeracion: string;
  documento: string;
  /** Hora de Lima, "YYYY-MM-DDTHH:mm:ss" */
  fecha: string;
  total: number;
  /** Solo si se pagó con un único método (compatibilidad); el detalle está en `pagos` */
  metodoPago?: MetodoPago;
  /** Cómo se pagó; puede combinar varios métodos y suma el total */
  pagos?: PagoVenta[];
  receptor: { tipoDocumento: string; numeroDocumento: string; razonSocial: string };
  items: LineaRegistrada[];
  estado: string | null;
  /** Turno en el que se vendió (si el negocio usa turnos) */
  turnoId?: string | null;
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
  /** Unidades vendidas por producto */
  porUnidades: Record<string, number>;
  /** Cantidad consumida de cada insumo por las recetas vendidas */
  porInsumo: Record<string, number>;
  /** Unidades base compradas por producto/insumo */
  porCompra: Record<string, number>;
  /** Monto comprado */
  compras: number;
};

/** Contadores que se suman (ADD) al agregado del día y al del turno. */
export function agregadosVenta(v: VentaRegistrada): Record<string, number> {
  const suma: Record<string, number> = { t: v.total, n: 1 };
  const acumular = (k: string, x: number) => (suma[k] = Math.round(((suma[k] ?? 0) + x) * 10000) / 10000);
  let ganancia = 0;
  acumular(`d_${v.documento}`, v.total);
  if (v.pagos?.length) for (const p of v.pagos) acumular(`m_${p.metodo}`, p.monto);
  else if (v.metodoPago) acumular(`m_${v.metodoPago}`, v.total);
  for (const it of v.items) {
    const monto = r2(it.cantidad * it.precioUnitario);
    if (it.categoria) acumular(`c_${it.categoria}`, monto);
    if (it.productoId) {
      acumular(`p_${it.productoId}`, monto);
      acumular(`u_${it.productoId}`, it.cantidad);
    }
    for (const c of it.consumos ?? []) acumular(`i_${c.insumoId}`, c.cantidad);
    if (it.costoUnitario !== undefined) ganancia += monto - r2(it.cantidad * it.costoUnitario);
  }
  if (ganancia) suma.g = r2(ganancia);
  return suma;
}

/** UpdateExpression ADD para un mapa de contadores */
export function sumarContadores(suma: Record<string, number>) {
  const claves = Object.keys(suma);
  return {
    UpdateExpression: `ADD ${claves.map((_, i) => `#a${i} :x${i}`).join(", ")}`,
    ExpressionAttributeNames: Object.fromEntries(claves.map((k, i) => [`#a${i}`, k])),
    ExpressionAttributeValues: Object.fromEntries(claves.map((k, i) => [`:x${i}`, suma[k]])),
  };
}

/** Prefijos de los contadores y el campo donde se leen */
export const PREFIJOS = {
  d_: "porDocumento",
  m_: "porMetodo",
  c_: "porCategoria",
  p_: "porProducto",
  u_: "porUnidades",
  i_: "porInsumo",
  k_: "porCompra",
} as const;
export type CampoMapa = (typeof PREFIJOS)[keyof typeof PREFIJOS];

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
  const suma = agregadosVenta(v);

  // Stock: los productos con receta no tienen stock propio; descuentan sus insumos.
  const stock = new Map<string, number>();
  const descontar = (id: string, cant: number) => stock.set(id, (stock.get(id) ?? 0) + cant);
  for (const it of v.items) {
    if (it.consumos?.length) for (const c of it.consumos) descontar(c.insumoId, c.cantidad);
    else if (it.productoId) descontar(it.productoId, it.cantidad);
  }

  const armar = (conTurno: boolean) => [
    {
      Put: {
        TableName: nombreTabla(),
        Item: { pk, sk: `V#${v.numeracion}`, ...v, turnoId: conTurno ? v.turnoId : null },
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
          pagos: v.pagos,
          ttl: Math.floor(Date.now() / 1000) + 3 * 24 * 3600,
        },
      },
    },
    { Update: { TableName: nombreTabla(), Key: { pk, sk: `D#${fecha}` }, ...sumarContadores(suma) } },
    ...[...stock].map(([id, cant]) => ({
      Update: {
        TableName: nombreTabla(),
        Key: { pk, sk: `P#${id}` },
        UpdateExpression: "ADD stock :menos",
        ExpressionAttributeValues: { ":menos": -cant },
      },
    })),
    ...(conTurno && v.turnoId
      ? [
          {
            // Solo si el turno sigue abierto; si se cerró mientras tanto, la venta se guarda sin turno
            Update: {
              TableName: nombreTabla(),
              Key: { pk, sk: `S#${v.turnoId}` },
              ...sumarContadores(suma),
              ConditionExpression: "attribute_exists(pk) AND estado = :ab",
              ExpressionAttributeValues: { ...sumarContadores(suma).ExpressionAttributeValues, ":ab": "abierto" },
            },
          },
        ]
      : []),
  ];

  const enviar = async (conTurno: boolean) => {
    await db().send(new TransactWriteCommand({ TransactItems: armar(conTurno) }));
  };
  try {
    await enviar(Boolean(v.turnoId));
    return true;
  } catch (e) {
    const err = e as Error & { CancellationReasons?: { Code?: string }[] };
    if (err.name !== "TransactionCanceledException") throw e;
    const razones = err.CancellationReasons ?? [];
    if (razones[0]?.Code === "ConditionalCheckFailed") return false; // ya registrada
    if (v.turnoId && razones.at(-1)?.Code === "ConditionalCheckFailed") {
      await enviar(false);
      return true;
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
  pagos?: PagoVenta[];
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
    pagos: i.pagos,
  }));
}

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
      porUnidades: {},
      porInsumo: {},
      porCompra: {},
      compras: it.cmp ?? 0,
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
export function sumarMapas(dias: ResumenDia[], campo: CampoMapa) {
  const out: Record<string, number> = {};
  for (const d of dias) for (const [k, x] of Object.entries(d[campo])) out[k] = Math.round(((out[k] ?? 0) + x) * 10000) / 10000;
  return out;
}
