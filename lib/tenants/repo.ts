import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";
import { perfilSchema } from "@/lib/perfiles/schema";
import { MARCA_DEFECTO, esColorHex } from "@/lib/tema";
import { tenantDev, type Tenant } from "./dev";

const SK_PERFIL = "PERFIL";

let dev: Tenant | undefined;

export async function obtenerTenant(id: string): Promise<Tenant | null> {
  if (!usaDynamo()) {
    dev ??= tenantDev();
    return dev.id === id ? dev : null;
  }

  const { Item } = await db().send(
    new GetCommand({
      TableName: nombreTabla(),
      Key: { pk: claveTenant(id), sk: SK_PERFIL },
    }),
  );
  if (!Item) return null;

  return {
    id,
    nombre: Item.nombre,
    ruc: Item.ruc,
    rucFacturador: Item.rucFacturador ?? undefined,
    pinHash: Item.pinHash,
    perfil: perfilSchema.parse(Item.perfil),
    series: Item.series,
    qrPagoKey: Item.qrPagoKey ?? null,
    marca: {
      marca: esColorHex(Item.marca?.marca) ? Item.marca.marca : MARCA_DEFECTO.marca,
      acento: esColorHex(Item.marca?.acento) ? Item.marca.acento : MARCA_DEFECTO.acento,
    },
  };
}

export async function guardarTenant(t: Tenant): Promise<void> {
  await db().send(
    new PutCommand({
      TableName: nombreTabla(),
      Item: {
        pk: claveTenant(t.id),
        sk: SK_PERFIL,
        nombre: t.nombre,
        ruc: t.ruc,
        ...(t.rucFacturador ? { rucFacturador: t.rucFacturador } : {}),
        pinHash: t.pinHash,
        perfil: t.perfil,
        series: t.series,
        qrPagoKey: t.qrPagoKey,
        marca: t.marca,
      },
    }),
  );
}
