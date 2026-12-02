import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

/**
 * Tabla única `caserito-main` (pk, sk, ttl). Sin CASERITO_TABLE la app usa
 * repositorios en memoria, solo para desarrollo local.
 *
 * Vercel reserva los nombres AWS_*, por eso las credenciales llegan en
 * variables CASERITO_AWS_*.
 */
export const nombreTabla = () => process.env.CASERITO_TABLE;
export const usaDynamo = () => Boolean(nombreTabla());

let cliente: DynamoDBDocumentClient | undefined;

export function db(): DynamoDBDocumentClient {
  if (!cliente) {
    const accessKeyId = process.env.CASERITO_AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.CASERITO_AWS_SECRET_ACCESS_KEY;
    cliente = DynamoDBDocumentClient.from(
      new DynamoDBClient({
        region: process.env.CASERITO_AWS_REGION ?? "us-east-2",
        credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
      }),
      { marshallOptions: { removeUndefinedValues: true } },
    );
  }
  return cliente;
}

export const claveTenant = (id: string) => `T#${id}`;
