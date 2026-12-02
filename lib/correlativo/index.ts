import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { claveTenant, db, nombreTabla, usaDynamo } from "@/lib/db/client";

/** Contadores en memoria, solo para desarrollo sin DynamoDB. */
const memoria = new Map<string, number>();

/**
 * Siguiente correlativo por tenant+serie. En DynamoDB es un ADD atómico:
 * dos dispositivos o instancias nunca reciben el mismo número.
 */
export async function siguienteCorrelativo(tenantId: string, serie: string): Promise<number> {
  if (!usaDynamo()) {
    const clave = `${tenantId}#${serie}`;
    const siguiente = (memoria.get(clave) ?? 0) + 1;
    memoria.set(clave, siguiente);
    return siguiente;
  }

  const { Attributes } = await db().send(
    new UpdateCommand({
      TableName: nombreTabla(),
      Key: { pk: claveTenant(tenantId), sk: `SERIE#${serie}` },
      UpdateExpression: "ADD n :uno",
      ExpressionAttributeValues: { ":uno": 1 },
      ReturnValues: "UPDATED_NEW",
    }),
  );
  return Attributes!.n as number;
}

export function formatearNumeracion(serie: string, correlativo: number): string {
  return `${serie}-${String(correlativo).padStart(6, "0")}`;
}
