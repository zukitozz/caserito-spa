import { cache } from "react";
import { randomUUID } from "node:crypto";
import { PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";

export const productoSchema = z.object({
  codigo: z.string().trim().max(30).default(""),
  nombre: z.string().trim().min(1).max(100),
  categoria: z.string().trim().min(1).max(40),
  unidad: z.enum(["unid", "kg"]),
  precioCompra: z.number().min(0).max(1_000_000),
  precioVenta: z.number().positive().max(1_000_000),
  stockMinimo: z.number().min(0).max(1_000_000),
  proveedor: z.string().trim().max(80).default(""),
  activo: z.boolean().default(true),
});
export type DatosProducto = z.infer<typeof productoSchema>;
export type Producto = DatosProducto & { id: string; stock: number };

const SK = (id: string) => `P#${id}`;

function exigirDynamo() {
  if (!usaDynamo()) throw new Error("El catálogo requiere CASERITO_TABLE (DynamoDB) configurada");
}

const aProducto = (i: Record<string, unknown>): Producto => ({
  id: String(i.sk).slice(2),
  codigo: (i.codigo as string) ?? "",
  nombre: i.nombre as string,
  categoria: i.categoria as string,
  unidad: i.unidad as "unid" | "kg",
  precioCompra: i.precioCompra as number,
  precioVenta: i.precioVenta as number,
  stock: (i.stock as number) ?? 0,
  stockMinimo: (i.stockMinimo as number) ?? 0,
  proveedor: (i.proveedor as string) ?? "",
  activo: i.activo !== false,
});

/** Todos los productos del negocio, por nombre. Una consulta por petición (cache de React). */
export const listarProductos = cache(async (tenantId: string): Promise<Producto[]> => {
  if (!usaDynamo()) return [];
  const out: Producto[] = [];
  let key: Record<string, unknown> | undefined;
  do {
    const r = await db().send(
      new QueryCommand({
        TableName: nombreTabla(),
        KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)",
        ExpressionAttributeValues: { ":pk": claveTenant(tenantId), ":p": "P#" },
        ExclusiveStartKey: key,
      }),
    );
    out.push(...(r.Items ?? []).map(aProducto));
    key = r.LastEvaluatedKey;
  } while (key);
  return out.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
});

export async function crearProducto(tenantId: string, datos: DatosProducto, stock: number): Promise<Producto> {
  exigirDynamo();
  const id = randomUUID().slice(0, 8);
  await db().send(
    new PutCommand({
      TableName: nombreTabla(),
      Item: { pk: claveTenant(tenantId), sk: SK(id), ...datos, stock },
      ConditionExpression: "attribute_not_exists(pk)",
    }),
  );
  return { id, ...datos, stock };
}

/**
 * Actualiza los datos del producto. El stock solo se toca si se pasa `stock`
 * (ajuste manual): así una edición no pisa descuentos de ventas concurrentes.
 */
export async function actualizarProducto(
  tenantId: string,
  id: string,
  datos: DatosProducto,
  stock?: number,
): Promise<boolean> {
  exigirDynamo();
  const campos: Record<string, unknown> = { ...datos };
  if (stock !== undefined) campos.stock = stock;
  const nombres = Object.keys(campos);
  try {
    await db().send(
      new UpdateCommand({
        TableName: nombreTabla(),
        Key: { pk: claveTenant(tenantId), sk: SK(id) },
        UpdateExpression: `SET ${nombres.map((_, i) => `#n${i} = :v${i}`).join(", ")}`,
        ExpressionAttributeNames: Object.fromEntries(nombres.map((n, i) => [`#n${i}`, n])),
        ExpressionAttributeValues: Object.fromEntries(nombres.map((n, i) => [`:v${i}`, campos[n]])),
        ConditionExpression: "attribute_exists(pk)",
      }),
    );
    return true;
  } catch (e) {
    if ((e as Error).name === "ConditionalCheckFailedException") return false;
    throw e;
  }
}

export const stockBajo = (p: Producto) => p.activo && p.stock <= p.stockMinimo;
