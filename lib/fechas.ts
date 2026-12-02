import { fechaLima } from "@/lib/facturacion/builder";

/** Fecha de hoy en Lima, "YYYY-MM-DD" (el servidor corre en UTC). */
export const hoyLima = () => fechaLima(new Date()).slice(0, 10);

/** Suma días a una fecha "YYYY-MM-DD" sin depender de la zona horaria. */
export function sumarDias(fecha: string, dias: number): string {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Los últimos n días terminando en hoy, de más antiguo a más reciente. */
export function ultimosDias(n: number): string[] {
  const hoy = hoyLima();
  return Array.from({ length: n }, (_, i) => sumarDias(hoy, i - (n - 1)));
}

export function etiquetaDia(fecha: string, corta = false): string {
  const [y, m, d] = fecha.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  const dia = f.toLocaleDateString("es-PE", { weekday: "short", timeZone: "UTC" }).replace(".", "");
  return corta ? `${d}/${m}` : `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${d}`;
}

export function saludo(): string {
  const h = Number(fechaLima(new Date()).slice(11, 13));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}
