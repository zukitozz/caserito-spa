import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { db, nombreTabla, usaDynamo } from "@/lib/db/client";

const MAX_FALLOS = 5;
const VENTANA_S = 5 * 60;

/** Solo desarrollo: en Vercel cada instancia tiene su propia memoria, por eso en producción va a DynamoDB (con TTL). */
const memoria = new Map<string, { n: number; hasta: number }>();

const clave = (c: string) => ({ pk: `RL#${c}`, sk: "LOGIN" });

export async function estaBloqueado(c: string): Promise<boolean> {
  if (!usaDynamo()) {
    const e = memoria.get(c);
    return !!e && e.hasta > Date.now() && e.n >= MAX_FALLOS;
  }
  const { Item } = await db().send(
    new GetCommand({ TableName: nombreTabla(), Key: clave(c), ConsistentRead: true }),
  );
  return !!Item && Item.ttl > Date.now() / 1000 && Item.n >= MAX_FALLOS;
}

export async function registrarFallo(c: string): Promise<void> {
  if (!usaDynamo()) {
    const e = memoria.get(c);
    const vigente = e && e.hasta > Date.now() ? e : { n: 0, hasta: Date.now() + VENTANA_S * 1000 };
    memoria.set(c, { n: vigente.n + 1, hasta: vigente.hasta });
    return;
  }
  const ahora = Math.floor(Date.now() / 1000);
  await db().send(
    new UpdateCommand({
      TableName: nombreTabla(),
      Key: clave(c),
      // Si la ventana anterior ya expiró (TTL borra con retraso), reinicia el contador.
      UpdateExpression:
        "SET n = if_not_exists(n, :cero) + :uno, #ttl = if_not_exists(#ttl, :ttl)",
      ConditionExpression: "attribute_not_exists(#ttl) OR #ttl > :ahora",
      ExpressionAttributeNames: { "#ttl": "ttl" },
      ExpressionAttributeValues: { ":cero": 0, ":uno": 1, ":ttl": ahora + VENTANA_S, ":ahora": ahora },
    }),
  ).catch(async (e: { name?: string }) => {
    if (e.name !== "ConditionalCheckFailedException") throw e;
    await db().send(
      new UpdateCommand({
        TableName: nombreTabla(),
        Key: clave(c),
        UpdateExpression: "SET n = :uno, #ttl = :ttl",
        ExpressionAttributeNames: { "#ttl": "ttl" },
        ExpressionAttributeValues: { ":uno": 1, ":ttl": ahora + VENTANA_S },
      }),
    );
  });
}

export async function limpiar(c: string): Promise<void> {
  if (!usaDynamo()) {
    memoria.delete(c);
    return;
  }
  await db().send(
    new UpdateCommand({
      TableName: nombreTabla(),
      Key: clave(c),
      UpdateExpression: "SET n = :cero",
      ExpressionAttributeValues: { ":cero": 0 },
    }),
  );
}
