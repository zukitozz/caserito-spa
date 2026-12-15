import { randomUUID } from "node:crypto";
import { QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";
import type { Producto } from "@/lib/catalogo/repo";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";
import { r2 } from "@/lib/format";
import { sumarContadores } from "@/lib/ventas/repo";

export const lineaCompraSchema = z.object({
  productoId: z.string().regex(/^[0-9a-f]{8}$/),
  /** Cuántas presentaciones se compraron (3 cubetas) */
  cantidad: z.number().positive().max(1_000_000),
  presentacion: z.string().trim().max(30).default(""),
  /** Unidades base por presentación (una cubeta rinde 40 bolas) */
  rinde: z.number().positive().max(1_000_000).default(1),
  /** Lo pagado por esa línea (con IGV) */
  costoTotal: z.number().min(0).max(10_000_000),
});

export const compraSchema = z.object({
  /** YYYY-MM-DD; por defecto hoy (Lima) */
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  proveedor: z.string().trim().max(80).default(""),
  /** Factura o guía del proveedor, a modo de referencia */
  documento: z.string().trim().max(40).default(""),
  items: z.array(lineaCompraSchema).min(1).max(50),
});
export type DatosCompra = z.infer<typeof compraSchema>;

export type LineaCompraRegistrada = z.infer<typeof lineaCompraSchema> & {
  nombre: string;
  /** Unidades base que entran al stock */
  unidades: number;
  unidad: "unid" | "kg";
};

export type Compra = {
  id: string;
  fecha: string;
  proveedor: string;
  documento: string;
  total: number;
  items: LineaCompraRegistrada[];
};

const redondear4 = (n: number) => Math.round(n * 10000) / 10000;

/**
 * Registra la compra en UNA transacción: el registro C#, el total del día (D#) y, por cada producto,
 * suma el stock y actualiza el último costo de compra (costo por unidad base).
 */
export async function registrarCompra(
  tenantId: string,
  datos: DatosCompra & { fecha: string },
  catalogo: Map<string, Producto>,
): Promise<Compra> {
  if (!usaDynamo()) throw new Error("Las compras requieren CASERITO_TABLE (DynamoDB) configurada");
  const pk = claveTenant(tenantId);
  const id = randomUUID().slice(0, 8);

  const items: LineaCompraRegistrada[] = datos.items.map((l) => {
    const p = catalogo.get(l.productoId);
    if (!p) throw new Error("Producto inexistente");
    return { ...l, nombre: p.nombre, unidad: p.unidad, unidades: redondear4(l.cantidad * l.rinde) };
  });
  const total = r2(items.reduce((a, l) => a + l.costoTotal, 0));

  // Un mismo producto en varias líneas: una sola actualización (DynamoDB no admite dos sobre la misma clave)
  const porProducto = new Map<string, { unidades: number; costo: number }>();
  for (const l of items) {
    const x = porProducto.get(l.productoId) ?? { unidades: 0, costo: 0 };
    porProducto.set(l.productoId, { unidades: x.unidades + l.unidades, costo: x.costo + l.costoTotal });
  }

  const suma: Record<string, number> = { cmp: total };
  for (const [pid, x] of porProducto) suma[`k_${pid}`] = redondear4(x.unidades);

  const compra: Compra = { id, fecha: datos.fecha, proveedor: datos.proveedor, documento: datos.documento, total, items };
  await db().send(
    new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: nombreTabla(), Item: { pk, sk: `C#${datos.fecha}#${id}`, ...compra } } },
        { Update: { TableName: nombreTabla(), Key: { pk, sk: `D#${datos.fecha}` }, ...sumarContadores(suma) } },
        ...[...porProducto].map(([pid, x]) => ({
          Update: {
            TableName: nombreTabla(),
            Key: { pk, sk: `P#${pid}` },
            UpdateExpression: "ADD stock :mas SET precioCompra = :costo",
            ConditionExpression: "attribute_exists(pk)",
            ExpressionAttributeValues: { ":mas": redondear4(x.unidades), ":costo": redondear4(x.costo / x.unidades) },
          },
        })),
      ],
    }),
  );
  return compra;
}

/** Compras entre dos fechas "YYYY-MM-DD" (inclusive), la más reciente primero. */
export async function listarCompras(tenantId: string, desde: string, hasta: string): Promise<Compra[]> {
  if (!usaDynamo()) return [];
  const out: Compra[] = [];
  let key: Record<string, unknown> | undefined;
  do {
    const r = await db().send(
      new QueryCommand({
        TableName: nombreTabla(),
        KeyConditionExpression: "pk = :pk AND sk BETWEEN :a AND :b",
        ExpressionAttributeValues: { ":pk": claveTenant(tenantId), ":a": `C#${desde}`, ":b": `C#${hasta}~` },
        ExclusiveStartKey: key,
      }),
    );
    out.push(
      ...(r.Items ?? []).map((i) => ({
        id: i.id as string,
        fecha: i.fecha as string,
        proveedor: (i.proveedor as string) ?? "",
        documento: (i.documento as string) ?? "",
        total: i.total as number,
        items: i.items as LineaCompraRegistrada[],
      })),
    );
    key = r.LastEvaluatedKey;
  } while (key);
  return out.sort((a, b) => b.fecha.localeCompare(a.fecha));
}
