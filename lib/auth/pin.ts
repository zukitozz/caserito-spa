import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/** Formato: scrypt$<salt hex>$<hash hex> */
export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(pin, salt, 32).toString("hex")}`;
}

export function verificarPin(pin: string, almacenado: string): boolean {
  const [alg, saltHex, hashHex] = almacenado.split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, "hex");
  const calculado = scryptSync(pin, Buffer.from(saltHex, "hex"), esperado.length);
  return timingSafeEqual(esperado, calculado);
}
